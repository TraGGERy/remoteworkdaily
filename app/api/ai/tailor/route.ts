import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getUserProfile } from "@/lib/user-profiles-repository";
import { getJobById } from "@/lib/jobs-repository";
import {
  tailorApplication,
  CandidateProfileInput,
  CandidateExperience,
  JobTargetInput,
  TailoredApplicationData,
  parseResumeText,
  sanitizeCoverLetterParagraphs,
  stripHtmlTags,
} from "@/lib/ai-tailor";
import { generateApplicationPdf, PdfGeneratorOptions } from "@/lib/pdf-generator";

export const dynamic = "force-dynamic";

interface LlmTailorPatch {
  professionalSummary?: string;
  experiences?: CandidateExperience[];
  coverLetterParagraphs?: string[];
  atsStrengths?: string[];
  atsRecommendations?: string[];
}

const STRICT_HONEST_SYSTEM_PROMPT = `You are a strict, 100% honest resume & cover letter editor.
CRITICAL NON-FABRICATION RULES:
1. Ground EVERY SINGLE FACT strictly in the candidate's pasted resume text.
2. NEVER invent employers, job titles, dates, degrees, universities, skills, tools, or metrics/percentages that do not appear in the candidate's pasted resume.
3. If an achievement bullet lacks a real metric in the candidate's resume, do NOT make up a percentage — append "[Add your metric/achievement here]" instead.
4. Return ONLY valid JSON matching this exact shape:
{
  "professionalSummary": "string (2-3 honest sentences grounded in the resume)",
  "experiences": [{ "title": "string", "company": "string", "location": "string", "period": "string", "bullets": ["string"] }],
  "coverLetterParagraphs": ["p1", "p2", "p3", "p4"],
  "atsStrengths": ["string"],
  "atsRecommendations": ["string"]
}`;

async function enhanceWithRealLlm(
  resumeText: string,
  jobTarget: JobTargetInput,
  baseline: TailoredApplicationData
): Promise<{ patch: LlmTailorPatch; provider: "openai" | "gemini" } | null> {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!openaiKey && !geminiKey) return null;

  const userPrompt = [
    `TARGET ROLE: ${jobTarget.jobTitle} at ${jobTarget.company} (${jobTarget.location || "Remote"})`,
    `TARGET JOB DESCRIPTION:\n${stripHtmlTags(jobTarget.description || "").slice(0, 2200)}`,
    `VERIFIED MATCHED KEYWORDS: ${baseline.matchedKeywords.join(", ") || "None"}`,
    `MISSING JD KEYWORDS (DO NOT CLAIM THESE): ${baseline.missingKeywords.join(", ") || "None"}`,
    `CANDIDATE'S REAL PASTED RESUME:\n${resumeText.slice(0, 6000)}`,
    `Tailor the summary, experience bullets, and 4 cover letter paragraphs using ONLY facts from the candidate's resume above. Never fabricate employers, degrees, dates, skills, or numbers.`,
  ].join("\n\n");

  try {
    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_TAILOR_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: STRICT_HONEST_SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) {
        const json = await res.json();
        const content = json?.choices?.[0]?.message?.content;
        if (typeof content === "string") {
          const parsed = JSON.parse(content) as LlmTailorPatch;
          return { patch: parsed, provider: "openai" };
        }
      }
    }

    if (geminiKey) {
      const model = process.env.GEMINI_TAILOR_MODEL || "gemini-2.0-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: STRICT_HONEST_SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const content = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof content === "string") {
          const parsed = JSON.parse(content) as LlmTailorPatch;
          return { patch: parsed, provider: "gemini" };
        }
      }
    }
  } catch (err) {
    console.warn("[AI Tailor] LLM call fell back to honest structured tailoring:", err);
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    let resumeText = body.resumeText || "";
    const jobId = body.jobId;
    let jobTitle = body.jobTitle || "Specialist";
    let company = body.company || "Hiring Company";
    let description = body.description || "";
    let jobLocation = body.jobLocation || body.location || "Remote";
    let requirements: string[] = Array.isArray(body.requirements) ? body.requirements : [];
    let tags: string[] = Array.isArray(body.tags) ? body.tags : [];

    const format = body.format || "json"; // "json" | "pdf"
    const options: PdfGeneratorOptions = body.options || {
      includeCoverLetter: true,
      includeCv: true,
      template: body.template || "executive",
    };

    if (jobId) {
      const job = getJobById(jobId);
      if (job) {
        jobTitle = job.title || jobTitle;
        company = job.company || company;
        jobLocation = job.location || jobLocation;
        description = job.description ? stripHtmlTags(job.description) : description;
        if (job.requirements && job.requirements.length > 0) {
          requirements = job.requirements;
        }
        if (job.tags && job.tags.length > 0) {
          tags = job.tags;
        }
      }
    }

    // Try to load saved candidate profile from Clerk/Supabase if available
    let isPro = false;
    const candidateName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    let candidateEmail = typeof body.email === "string" ? body.email.trim() : "";
    const candidatePhone = typeof body.phone === "string" ? body.phone.trim() : "";
    let candidateLocation = body.candidateLocation || body.location || "Remote / Worldwide";
    let candidateSkills: string[] = Array.isArray(body.skills) ? body.skills : [];
    let candidateTitle = body.currentTitle || "";

    try {
      const { userId } = await auth();
      if (userId) {
        const profile = await getUserProfile(userId);
        if (profile) {
          if (!resumeText && profile.resume_text) {
            resumeText = profile.resume_text;
          }
          if (profile.email && (!candidateEmail || candidateEmail.includes("example.com"))) {
            candidateEmail = profile.email;
          }
          if (profile.skills && profile.skills.length > 0 && candidateSkills.length === 0) {
            candidateSkills = profile.skills;
          }
          if (profile.preferred_location && !body.candidateLocation) {
            candidateLocation = profile.preferred_location;
          }
          if (profile.target_roles && profile.target_roles.length > 0 && !candidateTitle) {
            candidateTitle = profile.target_roles[0];
          }
          isPro = Boolean(profile.is_pro);
        }
      }
    } catch {
      // Guest / local session supported seamlessly
    }

    // Parse resume text into structured components if provided
    const parsedResume = parseResumeText(resumeText, candidateTitle || jobTitle);

    const resolvedName = candidateName || "[Your Name]";
    const resolvedEmail =
      candidateEmail && !candidateEmail.includes("example.com")
        ? candidateEmail
        : parsedResume.extractedEmail || "";
    const resolvedPhone = candidatePhone || parsedResume.extractedPhone || "";

    const candidateProfile: CandidateProfileInput = {
      fullName: resolvedName,
      email: resolvedEmail,
      phone: resolvedPhone,
      location: candidateLocation,
      linkedinUrl: body.linkedinUrl || parsedResume.extractedLinkedin || "",
      portfolioUrl: body.portfolioUrl || parsedResume.extractedPortfolio || "",
      currentTitle: candidateTitle || undefined,
      summary: body.summary || parsedResume.summary,
      skills: candidateSkills.length > 0 ? candidateSkills : parsedResume.skills,
      experiences:
        Array.isArray(body.experiences) && body.experiences.length > 0
          ? body.experiences
          : parsedResume.experiences.length > 0
          ? parsedResume.experiences
          : undefined,
      education:
        Array.isArray(body.education) && body.education.length > 0
          ? body.education
          : parsedResume.education.length > 0
          ? parsedResume.education
          : undefined,
      baseResumeText: resumeText,
    };

    const jobTarget: JobTargetInput = {
      jobId,
      jobTitle,
      company,
      description,
      requirements,
      tags,
      location: jobLocation,
    };

    const tailoredData = tailorApplication(candidateProfile, jobTarget);
    let aiProvider: "openai" | "gemini" | "structured" = "structured";

    // When an LLM API key is configured and the user pasted real resume text, run grounded LLM tailoring
    if (resumeText.trim().length > 20) {
      const llmResult = await enhanceWithRealLlm(resumeText, jobTarget, tailoredData);
      if (llmResult) {
        aiProvider = llmResult.provider;
        const { patch } = llmResult;
        if (typeof patch.professionalSummary === "string" && patch.professionalSummary.trim().length > 20) {
          tailoredData.cv.professionalSummary = patch.professionalSummary.trim();
        }
        if (Array.isArray(patch.experiences) && patch.experiences.length > 0) {
          const validExps = patch.experiences.filter(
            (e) => e && typeof e.title === "string" && Array.isArray(e.bullets) && e.bullets.length > 0
          );
          if (validExps.length > 0) {
            tailoredData.cv.experiences = validExps;
          }
        }
        if (Array.isArray(patch.coverLetterParagraphs) && patch.coverLetterParagraphs.length > 0) {
          const cleanParas = sanitizeCoverLetterParagraphs(patch.coverLetterParagraphs);
          if (cleanParas.length > 0) {
            const contactFooter = [tailoredData.candidate.email, tailoredData.candidate.phone]
              .filter(Boolean)
              .join("  |  ");
            tailoredData.coverLetter.paragraphs = cleanParas;
            tailoredData.coverLetter.fullText = `Dear Hiring Team at ${company},\n\n${cleanParas.join("\n\n")}\n\nSincerely,\n${tailoredData.candidate.fullName}${contactFooter ? `\n${contactFooter}` : ""}`;
          }
        }
        if (Array.isArray(patch.atsStrengths) && patch.atsStrengths.length > 0) {
          tailoredData.atsAnalysis.strengths = patch.atsStrengths.slice(0, 5);
        }
        if (Array.isArray(patch.atsRecommendations) && patch.atsRecommendations.length > 0) {
          tailoredData.atsAnalysis.recommendations = patch.atsRecommendations.slice(0, 5);
        }
      }
    }

    // If client requested direct binary PDF stream
    if (format === "pdf") {
      const doc = generateApplicationPdf(tailoredData, options);
      const pdfBuffer = doc.output("arraybuffer");
      const cleanName = resolvedName.replace(/[^a-zA-Z0-9_-]/g, "_") || "Candidate";
      const cleanCompany = company.replace(/[^a-zA-Z0-9_-]/g, "_") || "Company";
      const filename = `${cleanName}_${cleanCompany}_Application.pdf`;

      return new NextResponse(Buffer.from(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      aiProvider,
      matchScore: tailoredData.matchScore,
      matchedKeywords: tailoredData.matchedKeywords,
      missingKeywords: tailoredData.missingKeywords,
      fitBreakdown: tailoredData.fitBreakdown,
      atsAnalysis: tailoredData.atsAnalysis,
      interviewPrep: tailoredData.interviewPrep,
      coverLetter: tailoredData.coverLetter,
      cv: tailoredData.cv,
      tailoredCoverLetter: tailoredData.coverLetter.fullText,
      tailoredBulletPoints: tailoredData.cv.experiences.flatMap((e) => e.bullets).slice(0, 4),
      tailoredData,
      isPro,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
