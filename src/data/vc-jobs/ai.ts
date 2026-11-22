/**
 * DATA FOR THE "AI JOBS FOR ME" SECTION
 *
 * ai_employers.json and fit_rules.json are copies of the scraper's own files (tools/vc-jobs/vcjobs/data/);
 * tools/vc-jobs/tests/test_site_sync.py fails if they drift. Nothing here was fetched live.
 */
import aiJson from "./ai_employers.json";
import fitRulesJson from "./fit_rules.json";
import { createFit } from "@/lib/vc-jobs/fit";

export type AiEvidence = "seen" | "named" | "candidate" | "verified";

export interface AiEmployer {
  id: string;
  name: string;
  category: string;
  hq: string;
  offices: string[];
  angle: string;
  domain: string;
  careers_url: string | null;
  boards: string[];
  evidence: AiEvidence;
  evidence_note: string;
  grad_url?: string;
}

export interface AiProgramme {
  id: string;
  name: string;
  employer: string;
  kind: string;
  url: string;
  who: string;
  where: string;
  window: string;
  evidence: AiEvidence;
  evidence_note: string;
}

export const aiRegistry = aiJson as unknown as {
  version: number;
  verified_on: string;
  evidence_levels: Record<AiEvidence, string>;
  categories: Record<string, { label: string; ai_weight: number }>;
  employers: AiEmployer[];
  programmes: AiProgramme[];
  resources: { name: string; url: string; note: string }[];
};

export const fitRules = fitRulesJson;
export const fit = createFit(fitRulesJson);
export const AI_CATEGORIES = Object.entries(aiRegistry.categories).map(([id, c]) => ({ id, ...c }));

export interface SampleAd { id: string; label: string; title: string; location: string; category: string; description: string }

/** Invented ads for the fit checker. They are not real postings. */
export const SAMPLE_ADS: SampleAd[] = [
  { id: "newgrad", label: "New-grad ML engineer (invented)", title: "Machine Learning Engineer, New Grad", location: "London, UK", category: "frontier-lab",
    description: "MSc or BSc in Physics, Mathematics or Computer Science. Python and PyTorch. 0-2 years of experience. You will train and evaluate large models." },
  { id: "senior", label: "Senior research scientist (invented)", title: "Senior Research Scientist, Alignment", location: "San Francisco, CA", category: "frontier-lab",
    description: "PhD required. 6+ years of experience in ML research. Publications at top venues." },
  { id: "science", label: "AI-for-science engineer (invented)", title: "Applied Scientist, Weather and Climate", location: "Reading, UK", category: "public-research",
    description: "Master's or PhD in physics, mathematics or a related field. Numerical methods, differential equations, Python. 1-2 years of experience." },
  { id: "recruiter", label: "Recruiter (invented)", title: "Technical Recruiter, Research", location: "Berlin, Germany", category: "frontier-lab", description: "Source and hire research engineers." },
];
