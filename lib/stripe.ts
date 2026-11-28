import crypto from "crypto";
import Stripe from "stripe";
import { JOB_POSTING_PRICING, CANDIDATE_PRICING, CandidatePlanId } from "./constants";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder", {
  apiVersion: "2025-01-27.acacia" as unknown as Stripe.LatestApiVersion,
});

/**
 * Resolves the canonical application base URL across local dev and Vercel environments.
 */
export function getAppBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    "http://localhost:3000";

  const trimmed = raw.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export interface CheckoutParams {
  jobId: string;
  jobTitle: string;
  companyName: string;
  userEmail: string;
  addOns: {
    sticky?: boolean;
    highlight?: boolean;
    newsletter?: boolean;
    social?: boolean;
    verifiedBadge?: boolean;
  };
  successUrl: string;
  cancelUrl: string;
  mlVisitorId?: string;
  mlSessionId?: string;
  couponId?: string;
}

export async function createJobPostingCheckoutSession(params: CheckoutParams) {
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      price_data: {
        currency: "usd",
        product_data: {
          name: `Remote Job Post: ${params.jobTitle}`,
          description: `30-day listing on Remote Work Daily for ${params.companyName}`,
        },
        unit_amount: JOB_POSTING_PRICING.basePrice * 100,
      },
      quantity: 1,
    },
  ];

  if (params.addOns.sticky) {
    lineItems.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Add-on: Pinned to top for 30 days",
          description: JOB_POSTING_PRICING.addOns.sticky.description,
        },
        unit_amount: JOB_POSTING_PRICING.addOns.sticky.price * 100,
      },
      quantity: 1,
    });
  }

  if (params.addOns.highlight) {
    lineItems.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Add-on: Highlighted Coral Row",
          description: JOB_POSTING_PRICING.addOns.highlight.description,
        },
        unit_amount: JOB_POSTING_PRICING.addOns.highlight.price * 100,
      },
      quantity: 1,
    });
  }

  if (params.addOns.newsletter) {
    lineItems.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Add-on: Newsletter Blast (120k+ reach)",
          description: JOB_POSTING_PRICING.addOns.newsletter.description,
        },
        unit_amount: JOB_POSTING_PRICING.addOns.newsletter.price * 100,
      },
      quantity: 1,
    });
  }

  if (params.addOns.social) {
    lineItems.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Add-on: Social Media Promotion (Twitter/LinkedIn)",
          description: JOB_POSTING_PRICING.addOns.social.description,
        },
        unit_amount: JOB_POSTING_PRICING.addOns.social.price * 100,
      },
      quantity: 1,
    });
  }

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: params.userEmail,
      client_reference_id: `ml_${params.mlVisitorId || ''}__${params.mlSessionId || ''}`,
      line_items: lineItems,
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: {
        type: "job_post",
        jobId: params.jobId,
        jobTitle: params.jobTitle,
        companyName: params.companyName,
        sticky: params.addOns.sticky ? "true" : "false",
        highlight: params.addOns.highlight ? "true" : "false",
        ml_visitor_id: params.mlVisitorId ?? "",
        ml_session_id: params.mlSessionId ?? "",
      },
      payment_intent_data: {
        metadata: {
          type: "job_post",
          jobId: params.jobId,
          companyName: params.companyName,
          ml_visitor_id: params.mlVisitorId ?? "",
          ml_session_id: params.mlSessionId ?? "",
        },
      },
    },
    {
      idempotencyKey: `checkout-job-${params.jobId}`,
    }
  );

  return session;
}

export interface CandidateCheckoutParams {
  email: string;
  planId?: CandidatePlanId;
  successUrl: string;
  cancelUrl: string;
  mlVisitorId?: string;
  mlSessionId?: string;
  couponId?: string;
}

/**
 * Creates a Stripe Checkout Session for Candidate Subscriptions (Weekly/Monthly)
 * or One-Time Lifetime Access, modeled after CareerHound.io.
 */
export async function createCandidateSubscriptionCheckoutSession(params: CandidateCheckoutParams) {
  const planId = params.planId || "monthly";
  const plan = CANDIDATE_PRICING.plans[planId] || CANDIDATE_PRICING.plans.monthly;
  const isSubscription = plan.billingType === "subscription";
  const isCandidatePro = planId === "starter" || planId === "pro_monthly" || planId === "pro_quarterly" || planId === "weekly" || planId === "monthly" || planId === "lifetime";
  const metadataType = isCandidatePro ? "candidate_pro" : "candidate_subscription";

  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = {
    price_data: {
      currency: "usd",
      product_data: {
        name: `Remote Work Daily: ${plan.name}`,
        description: plan.description,
      },
      unit_amount: Math.round(plan.price * 100),
      ...(isSubscription
        ? {
            recurring: {
              interval: plan.interval as "week" | "month",
              ...(planId === "pro_quarterly" ? { interval_count: 3 } : {}),
            },
          }
        : {}),
    },
    quantity: 1,
  };

  const sessionCreateParams: Stripe.Checkout.SessionCreateParams = {
    mode: isSubscription ? "subscription" : "payment",
    customer_email: params.email,
    client_reference_id: `ml_${params.mlVisitorId || ''}__${params.mlSessionId || ''}`,
    line_items: [lineItem],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    allow_promotion_codes: !params.couponId ? true : undefined,
    ...(params.couponId ? { discounts: [{ coupon: params.couponId }] } : {}),
    metadata: {
      type: metadataType,
      planId: plan.id,
      email: params.email,
      ml_visitor_id: params.mlVisitorId ?? "",
      ml_session_id: params.mlSessionId ?? "",
    },
  };

  if (!isSubscription) {
    sessionCreateParams.customer_creation = "always";
    sessionCreateParams.payment_intent_data = {
      metadata: {
        type: metadataType,
        planId: plan.id,
        email: params.email,
        ml_visitor_id: params.mlVisitorId ?? "",
        ml_session_id: params.mlSessionId ?? "",
      },
    };
  } else {
    sessionCreateParams.subscription_data = {
      metadata: {
        type: metadataType,
        planId: plan.id,
        email: params.email,
        ml_visitor_id: params.mlVisitorId ?? "",
        ml_session_id: params.mlSessionId ?? "",
      },
    };
  }

  const session = await stripe.checkout.sessions.create(
    sessionCreateParams,
    {
      idempotencyKey: `checkout-candidate-${planId}-${crypto.randomUUID()}`,
    }
  );

  return session;
}

// Backward compatibility alias
export const createCandidateHunterPassCheckoutSession = createCandidateSubscriptionCheckoutSession;

/**
 * Cancels all active, trialing, or past_due Stripe subscriptions for the given email.
 * Ensures the customer will not incur future charges upon subscription cancellation or account deletion.
 */
export async function cancelStripeSubscription(email: string): Promise<boolean> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey || stripeKey.includes("placeholder")) {
    return true; // Test/Mock mode succeeds immediately
  }

  try {
    const customers = await stripe.customers.list({
      email: email.toLowerCase().trim(),
      limit: 1,
    });

    if (customers.data.length === 0) {
      return false;
    }

    const customerId = customers.data[0].id;
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 10,
    });

    let anyCancelled = false;
    for (const sub of subscriptions.data) {
      if (
        sub.status === "active" ||
        sub.status === "trialing" ||
        sub.status === "past_due" ||
        sub.status === "unpaid"
      ) {
        await stripe.subscriptions.cancel(sub.id);
        anyCancelled = true;
      }
    }

    return anyCancelled || subscriptions.data.length === 0;
  } catch (err) {
    console.warn("[Stripe] Failed to cancel subscription for", email, err);
    return false;
  }
}

/**
 * Checks whether an email has an active or trialing Stripe subscription directly via Stripe API.
 */
export async function getActiveStripeSubscription(email: string): Promise<{
  hasActive: boolean;
  subscriptionId?: string;
  status?: string;
} | null> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey || stripeKey.includes("placeholder")) {
    return null;
  }

  try {
    const customers = await stripe.customers.list({
      email: email.toLowerCase().trim(),
      limit: 1,
    });

    if (customers.data.length === 0) {
      return { hasActive: false };
    }

    const customerId = customers.data[0].id;
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 5,
    });

    const activeSub = subscriptions.data.find(
      (sub) => sub.status === "active" || sub.status === "trialing"
    );

    if (activeSub) {
      return {
        hasActive: true,
        subscriptionId: activeSub.id,
        status: activeSub.status,
      };
    }

    return { hasActive: false };
  } catch (err) {
    console.warn("[Stripe] Failed to check active subscription for", email, err);
    return null;
  }
}


/**
 * Creates a Stripe Customer Billing Portal session for self-serve management.
 */
export async function createCustomerPortalSession(params: {
  email: string;
  returnUrl: string;
}): Promise<string | null> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey || stripeKey.includes("placeholder")) {
    return null;
  }

  try {
    const customers = await stripe.customers.list({
      email: params.email.toLowerCase().trim(),
      limit: 1,
    });

    if (customers.data.length === 0) {
      return null;
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: customers.data[0].id,
      return_url: params.returnUrl,
    });

    return session.url;
  } catch (err) {
    console.warn("[Stripe] Failed to create portal session for", params.email, err);
    return null;
  }
}

/**
 * Creates a Stripe Checkout Session for $199 Employer Job Boost.
 * Highlights role in Coral, pins to top for 30 days, and includes metadata.type = 'job_boost'.
 */
export async function createJobBoostCheckoutSession(params: {
  jobId: string;
  userEmail: string;
  jobTitle?: string;
  companyName?: string;
  successUrl: string;
  cancelUrl: string;
  mlVisitorId?: string;
  mlSessionId?: string;
}) {
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = {
    price_data: {
      currency: "usd",
      product_data: {
        name: `Remote Work Daily: 30-Day Featured Job Boost ($199)`,
        description: `Pin "${params.jobTitle || "Job Listing"}" to top of the board with Coral row styling for 30 days.`,
      },
      unit_amount: 19900,
    },
    quantity: 1,
  };

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: params.userEmail,
    line_items: [lineItem],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: {
      type: "job_boost",
      jobId: params.jobId,
      jobTitle: params.jobTitle || "",
      companyName: params.companyName || "",
      email: params.userEmail,
      ml_visitor_id: params.mlVisitorId ?? "",
      ml_session_id: params.mlSessionId ?? "",
    },
    payment_intent_data: {
      metadata: {
        type: "job_boost",
        jobId: params.jobId,
        companyName: params.companyName || "",
        ml_visitor_id: params.mlVisitorId ?? "",
        ml_session_id: params.mlSessionId ?? "",
      },
    },
  });

  return session;
}



