import mammoth from "mammoth";
import Anthropic from "@anthropic-ai/sdk";

// ─── HTML → Markdown ─────────────────────────────────────────────────────────

function htmlToMarkdown(html: string): string {
  let md = html;

  // Block-level elements
  md = md.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, c) => `# ${stripTags(c)}\n\n`);
  md = md.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, c) => `## ${stripTags(c)}\n\n`);
  md = md.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, c) => `### ${stripTags(c)}\n\n`);
  md = md.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, (_, c) => `#### ${stripTags(c)}\n\n`);

  // Inline formatting before stripping tags
  md = md.replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**");
  md = md.replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**");
  md = md.replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, "_$1_");
  md = md.replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, "_$1_");

  // Lists
  md = md.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, c) => `- ${stripTags(c).trim()}\n`);
  md = md.replace(/<\/?[uo]l[^>]*>/gi, "\n");

  // Paragraphs and line breaks
  md = md.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, c) => `${stripTags(c).trim()}\n\n`);
  md = md.replace(/<br\s*\/?>/gi, "\n");

  // Strip remaining tags
  md = stripTags(md);

  // Normalize whitespace
  md = md.replace(/\n{3,}/g, "\n\n").trim();

  return md;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface EducationEntry {
  degree: string;
  institution: string;
  field: string;
  startYear: string;
  endYear: string;
}

export interface ExperienceEntry {
  title: string;
  company: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface LanguageEntry {
  language: string;
  level: string;
}

export interface ExtractedFields {
  fullName: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubUrl: string;
  currentRole: string;
  currentCompany: string;
  technicalSkills: string[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  languages: LanguageEntry[];
}

// ─── Extract from DOCX ───────────────────────────────────────────────────────

export async function extractFromDocx(buffer: Buffer): Promise<{ markdown: string }> {
  const result = await mammoth.convertToHtml({ buffer });
  const markdown = htmlToMarkdown(result.value);
  return { markdown };
}

// ─── Extract profile fields via Claude ───────────────────────────────────────

export async function extractProfileFields(
  cvMarkdown: string,
  apiKey: string
): Promise<ExtractedFields> {
  const client = new Anthropic({ apiKey });

  const message = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `Extract structured profile information from this CV. Return ONLY valid JSON matching the schema exactly — no markdown, no explanation.

Schema:
{
  "fullName": "string",
  "email": "string",
  "phone": "string",
  "linkedinUrl": "string",
  "githubUrl": "string",
  "currentRole": "string",
  "currentCompany": "string",
  "technicalSkills": ["string"],
  "education": [{ "degree": "string", "institution": "string", "field": "string", "startYear": "string", "endYear": "string" }],
  "experience": [{ "title": "string", "company": "string", "startDate": "string", "endDate": "string", "current": false, "description": "string" }],
  "languages": [{ "language": "string", "level": "string" }]
}

Use empty string "" for missing string fields, [] for missing arrays, false for missing booleans.

CV:
${cvMarkdown}`,
      },
    ],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "";

  // Strip possible markdown code fences
  const cleaned = text.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "").trim();

  const parsed = JSON.parse(cleaned) as ExtractedFields;
  return parsed;
}
