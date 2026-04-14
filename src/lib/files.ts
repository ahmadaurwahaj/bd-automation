import path from "path";
import fs from "fs/promises";
import yaml from "js-yaml";

const CAREER_OPS_ROOT = process.env.CAREER_OPS_ROOT ?? path.resolve(process.cwd(), "..");

export function userDataDir(userId: string) {
  return path.join(CAREER_OPS_ROOT, "gui", "data", "users", userId);
}

export async function createUserFiles(userId: string, opts: {
  fullName: string;
  email: string;
  location?: string;
  headline?: string;
  narrative?: string;
  superpowers?: string[];
  archetypes?: string[];
  seniority?: string;
  targetRoles?: string[];
  compensationMin?: string;
  compensationMax?: string;
  compensationCurrency?: string;
  remotePreference?: string;
  cvContent?: string;
  keywords?: string[];
  minScore?: number;
}) {
  const dir = userDataDir(userId);
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(path.join(dir, "reports"), { recursive: true });
  await fs.mkdir(path.join(dir, "output"), { recursive: true });
  await fs.mkdir(path.join(dir, "batch"), { recursive: true });

  // cv.md
  if (opts.cvContent?.trim()) {
    await fs.writeFile(path.join(dir, "cv.md"), opts.cvContent.trim(), "utf8");
  } else {
    await fs.writeFile(path.join(dir, "cv.md"), `# ${opts.fullName}\n\n${opts.email}${opts.location ? ` · ${opts.location}` : ""}\n\n## Summary\n\n_Add your summary here._\n\n## Experience\n\n_Add your experience here._\n\n## Education\n\n_Add your education here._\n\n## Skills\n\n_Add your skills here._\n`, "utf8");
  }

  // applications.md
  await fs.writeFile(
    path.join(dir, "applications.md"),
    "# Applications Tracker\n\n| # | Date | Company | Role | Score | Status | PDF | Report | Notes |\n|---|------|---------|------|-------|--------|-----|--------|-------|\n",
    "utf8"
  );

  // pipeline.md
  await fs.writeFile(
    path.join(dir, "pipeline.md"),
    "# Pipeline — Pending URLs\n\n_Add job URLs here, one per line. Run /career-ops pipeline to process them._\n",
    "utf8"
  );

  // profile.yml
  const profileData = {
    candidate: {
      name: opts.fullName,
      email: opts.email,
      location: opts.location ?? "",
      headline: opts.headline ?? "",
    },
    targets: {
      roles: opts.targetRoles ?? [],
      seniority: opts.seniority ?? "Senior",
      archetypes: opts.archetypes ?? [],
      remote_preference: opts.remotePreference ?? "No preference",
    },
    compensation: {
      min: opts.compensationMin ?? "",
      max: opts.compensationMax ?? "",
      currency: opts.compensationCurrency ?? "USD",
      walkaway: opts.compensationMin ?? "",
    },
    narrative: {
      headline: opts.headline ?? "",
      superpowers: opts.superpowers ?? [],
      summary: opts.narrative ?? "",
    },
    search: {
      min_score: opts.minScore ?? 3.5,
      keywords: opts.keywords ?? [],
    },
  };
  await fs.writeFile(path.join(dir, "profile.yml"), yaml.dump(profileData), "utf8");

  // portals.yml — copy from template and inject keywords
  const portalsTemplatePath = path.join(CAREER_OPS_ROOT, "templates", "portals.example.yml");
  let portalsContent = await fs.readFile(portalsTemplatePath, "utf8").catch(() => "");
  if (portalsContent && opts.keywords?.length) {
    // Add user keywords to title_filter.positive
    const keywordLines = opts.keywords.map((k) => `    - "${k}"`).join("\n");
    portalsContent = portalsContent.replace(
      /title_filter:\n  positive:/,
      `title_filter:\n  positive:\n    # User-defined keywords\n${keywordLines}`
    );
  }
  if (portalsContent) {
    await fs.writeFile(path.join(dir, "portals.yml"), portalsContent, "utf8");
  }

  // _profile.md — copy from template
  const profileTemplatePath = path.join(CAREER_OPS_ROOT, "modes", "_profile.template.md");
  const profileTemplate = await fs.readFile(profileTemplatePath, "utf8").catch(() => "# User Profile\n\n_Customize your archetypes and preferences here._\n");
  await fs.writeFile(path.join(dir, "_profile.md"), profileTemplate, "utf8");
}

/** Count pending (non-blank, non-comment) URLs in the user's pipeline.md */
export async function countPipelineItems(userId: string): Promise<number> {
  const pipelinePath = path.join(userDataDir(userId), "pipeline.md");
  const content = await fs.readFile(pipelinePath, "utf8").catch(() => "");
  const lines = content
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("http"));
  return lines.length;
}
