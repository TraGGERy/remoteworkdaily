#!/usr/bin/env node

/**
 * Purges fake synthetic jobs and bogus HR/aggregator emails from data/jobs.json.
 *
 * Removes:
 *   - Synthetic "[Direct ATS #...]" rows (e.g. from medical-aid-pool.json / batch generators)
 *   - Dead company fabrications (e.g. invisionapp.com/careers/invision-design-...)
 *   - Synthetic batch-generated IDs (job-<cat>-<num>-<hash>, med-aid-<num>-*, tech-remote-<num>-*)
 *   - Synthetic boilerplate template descriptions
 *
 * Scrubs (sets employerEmail = null):
 *   - @remoteworkdaily.com, @arbeitnow.*, @jobicy.com, @weworkremotely.com,
 *     @remoteok.com, @greenhouse.io (incl. subdomains), @lever.co, @ashbyhq.com
 *
 * Keeps all real scraped jobs intact!
 */

import fs from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "jobs.json");

const SYNTHETIC_TITLE_RE = /\[Direct ATS #\d+\]/i;
const DEAD_INVISION_RE = /invisionapp\.com/i;
const SYNTHETIC_CAT_ID_RE =
  /^job-(dev|ops|design|marketing|sales|finance|support|education|farming|trades|hospitality|exec|medical)-\d+-[a-f0-9]+$/i;
const SYNTHETIC_MED_ID_RE = /^med-aid-\d+/i;
const SYNTHETIC_TECH_ID_RE = /^tech-remote-\d+/i;
const SYNTHETIC_DESC_RE =
  /comprehensive health coverage, flexible async schedules, and remote technology stipends/i;

const BOGUS_EMAIL_DOMAIN_RE =
  /@(?:[a-z0-9-]+\.)*(?:remoteworkdaily\.com|arbeitnow\.[a-z.]+|jobicy\.com|weworkremotely\.com|remoteok\.com|greenhouse\.io|lever\.co|ashbyhq\.com)$/i;

function getSyntheticReason(job) {
  const id = String(job.id || "");
  const title = String(job.title || "");
  const desc = String(job.description || "");
  const applyUrl = String(job.applyUrl || "");
  const website = String(job.companyWebsite || "");

  if (SYNTHETIC_TITLE_RE.test(title)) return "direct_ats_hash";
  if (DEAD_INVISION_RE.test(applyUrl) || DEAD_INVISION_RE.test(website)) return "dead_invision";
  if (SYNTHETIC_CAT_ID_RE.test(id)) return "synthetic_cat_id";
  if (SYNTHETIC_MED_ID_RE.test(id)) return "synthetic_med_aid";
  if (SYNTHETIC_TECH_ID_RE.test(id)) return "synthetic_tech_remote";
  if (SYNTHETIC_DESC_RE.test(desc)) return "synthetic_template_desc";
  return null;
}

function isBogusEmployerEmail(email) {
  if (!email || typeof email !== "string") return false;
  return BOGUS_EMAIL_DOMAIN_RE.test(email.trim());
}

function main() {
  if (!fs.existsSync(DATA_FILE)) {
    console.error(`File not found: ${DATA_FILE}`);
    process.exit(1);
  }

  const beforeBytes = fs.statSync(DATA_FILE).size;
  const beforeMB = (beforeBytes / (1024 * 1024)).toFixed(2);

  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const jobs = JSON.parse(raw);

  if (!Array.isArray(jobs)) {
    console.error("data/jobs.json is not an array.");
    process.exit(1);
  }

  const beforeCount = jobs.length;
  const removedByReason = {};
  let removedCount = 0;
  let scrubbedEmailCount = 0;

  const cleaned = [];

  for (const job of jobs) {
    const reason = getSyntheticReason(job);
    if (reason) {
      removedCount++;
      removedByReason[reason] = (removedByReason[reason] || 0) + 1;
      continue;
    }

    if (isBogusEmployerEmail(job.employerEmail)) {
      job.employerEmail = null;
      scrubbedEmailCount++;
    }

    if (
      typeof job.companyWebsite === "string" &&
      /remoteworkdaily\.com/i.test(job.companyWebsite)
    ) {
      delete job.companyWebsite;
    }

    cleaned.push(job);
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(cleaned), "utf8");

  const afterBytes = fs.statSync(DATA_FILE).size;
  const afterMB = (afterBytes / (1024 * 1024)).toFixed(2);
  const savedMB = ((beforeBytes - afterBytes) / (1024 * 1024)).toFixed(2);

  console.log("========================================================");
  console.log("RemoteWorkDaily — Synthetic Job & Email Purge Summary");
  console.log("========================================================");
  console.log(`Jobs before:            ${beforeCount.toLocaleString()}`);
  console.log(`Jobs removed:           ${removedCount.toLocaleString()}`);
  console.log(`Jobs after:             ${cleaned.length.toLocaleString()}`);
  console.log(`Bogus emails scrubbed:  ${scrubbedEmailCount.toLocaleString()} (set to null)`);
  console.log(`File size before:       ${beforeMB} MB`);
  console.log(`File size after:        ${afterMB} MB (saved ${savedMB} MB)`);
  console.log("Removal breakdown:", removedByReason);
  console.log("========================================================");
}

main();
