import { redirect } from "next/navigation";

/**
 * Remote Work Daily is 100% focused on remote job seekers.
 * Redirect any legacy /hire-remotely traffic cleanly to the Candidate Pro plans page.
 */
export default function HireRemotelyRedirectPage() {
  redirect("/pro");
}
