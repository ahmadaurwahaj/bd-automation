# AI Job Scraper Implementation Plan

## Goal

Make JobOS job extraction work reliably across unknown job portals while preserving the current dedicated XING and StepStone scrapers.

The production approach is a hybrid scraper:

```text
Dedicated portal scraper
Generic deterministic scraper
AI DOM extraction fallback
```

Stagehand should not be the default scraper for normal saves. The extension already has access to the user's rendered page and browser session, so sending a sanitized DOM snapshot to a backend AI endpoint is simpler, faster, cheaper, and less likely to trigger portal automation defenses. Stagehand should be reserved for future interactive flows such as opening hidden sections, multi-step application pages, login flows, and auto-apply.

## Model Choice

Use Gemini as the AI extraction model.

Environment variables:

```env
AI_JOB_EXTRACT_ENABLED=true
GEMINI_API_KEY=
GEMINI_JOB_EXTRACT_MODEL=gemini-3.1-flash-lite
```

Keep the model configurable because Gemini model IDs can change between preview and stable releases.

## Extraction Flow

```text
User opens extension
  -> content script captures current page snapshot
  -> XING or StepStone scraper runs first when host matches
  -> generic scraper runs for every other portal
  -> extractor returns job + confidence + missing fields
  -> if confidence is low, call backend AI extraction endpoint
  -> backend validates AI JSON with Zod
  -> existing /api/extension/jobs saves, dedupes, scores, and returns result
```

## Extension Page Snapshot

The extension should not send full raw HTML. It should send a reduced page snapshot:

```ts
{
  url: string;
  hostname: string;
  pageTitle: string;
  jsonLdJobPostings: unknown[];
  meta: Record<string, string>;
  mainText: string;
  visibleTextBlocks: Array<{
    tag: string;
    text: string;
    scoreHints: string[];
  }>;
  candidatePanels: Array<{
    text: string;
    hasHeading: boolean;
    hasApplyButton: boolean;
    jobLinkCount: number;
    score: number;
  }>;
  timestamp: string;
}
```

Strip before sending:

- `script`, `style`, SVG, images, tracking pixels
- navigation, footer, cookie banners
- ads and sponsored blocks
- similar/recommended job sections
- repeated job cards
- hidden text

## Left List / Right Detail Layouts

Some portals show search results on the left and the selected job detail on the right. The scraper must detect and prefer the right/detail panel.

Candidate panel scoring:

```text
+ h1/h2 title exists
+ apply/bewerben button exists
+ long description exists
+ company/location/salary are nearby
+ URL/title matches current selected job
-- many links to other jobs
-- heading says similar/recommended jobs
-- repeated card-like structure
-- short text block with only title/company/location
```

The highest scoring panel becomes the preferred source for deterministic and AI extraction.

## Dedicated Scrapers

Dedicated scrapers remain first:

```text
XING -> scrapeXing()
StepStone -> scrapeStepStone()
```

XING requirements:

- remove similar/recommended job sections
- ignore cards linking to other XING job URLs
- prioritize explicit salary blocks over salary examples in the description
- match JSON-LD only when URL or visible title matches current job

StepStone requirements:

- keep current working scraper behavior
- only change if a concrete StepStone bug appears

## Generic Deterministic Extractor

Generic extraction order:

```text
1. JSON-LD JobPosting
2. OpenGraph/meta tags
3. selected detail panel
4. main/article text
5. DOM heuristics
```

Return:

```ts
{
  job: Partial<ExtractedJob> | null;
  confidence: number;
  missingFields: string[];
  warnings: string[];
  evidence: Record<string, string>;
}
```

Suggested confidence scoring:

```text
title present: +20
company present: +20
description > 500 chars: +20
application/current URL valid: +15
location present: +10
salary present: +5
employment type present: +5
posted date present: +5
similar-job contamination detected: -30
many unrelated job links in selected text: -20
```

Call AI when:

```text
confidence < 75
or missing title/company/description
or similar-job contamination detected
or salary is ambiguous
```

## AI Extraction Endpoint

Add:

```text
POST /api/extension/extract-job
```

Request:

```ts
{
  url: string;
  hostname: string;
  pageTitle: string;
  snapshot: PageSnapshot;
  deterministicResult?: {
    job: Partial<ExtractedJob> | null;
    confidence: number;
    missingFields: string[];
    warnings: string[];
  };
}
```

Response:

```ts
{
  job: {
    title: string;
    company: string;
    location: string | null;
    remotePolicy: "remote" | "hybrid" | "onsite" | "flexible" | null;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryCurrency: string | null;
    salaryPeriod: "annual" | "monthly" | "hourly" | null;
    employmentType: string | null;
    postedAt: string | null;
    description: string;
    applicationUrl: string;
    source: string;
    scrapedAt: string;
  };
  confidence: number;
  warnings: string[];
  extractor: "ai";
}
```

## AI Prompt Contract

System instruction:

```text
You extract structured job posting data from sanitized page content.
Extract only the current job posting.
Ignore similar jobs, recommended jobs, search result cards, ads, navigation, footer, and unrelated numbers.
If a field is not explicitly present, return null.
Do not invent data.
Return only valid JSON matching the provided schema.
```

Important salary rule:

```text
If multiple salary values exist, prefer the salary shown in the job header, summary, salary block, or compensation block.
Do not use example commissions, training values, company revenue, team size, vacation days, percentages, or unrelated benefit numbers.
```

Important panel rule:

```text
If the page contains a left job list and a right detail panel, extract from the detail panel.
Ignore list cards unless they identify the selected/current job.
```

## Backend Validation

Validate AI output with Zod before saving.

Rules:

- `title`, `company`, `description`, `applicationUrl`, and `source` are required
- `applicationUrl` must be a valid URL
- salary values must be reasonable
- `salaryMin <= salaryMax`
- `salaryPeriod` must be `annual`, `monthly`, `hourly`, or `null`
- `remotePolicy` must match supported values
- description must not be a list of unrelated jobs

If validation fails:

```text
1. Retry once with validation errors included in the prompt
2. If it still fails, fall back to deterministic result when usable
3. Otherwise return an extraction error to the popup
```

## Cost Controls

Before calling Gemini:

- cap snapshot text size
- send only top candidate panels
- include JSON-LD and meta separately
- remove repeated job cards
- remove very long unrelated sections
- cache by normalized URL + content hash

Target token budget:

```text
Input: 8k-15k tokens per difficult job page
Output: <1k tokens
```

## Observability

Log/store extraction metadata:

```ts
{
  extractorUsed: "xing" | "stepstone" | "generic" | "ai";
  confidence: number;
  missingFields: string[];
  warnings: string[];
  model?: string;
  inputTokenEstimate?: number;
  outputTokenEstimate?: number;
}
```

Do not expose noisy internals in the popup. Use this for debugging bad extractions.

## Popup Behavior

Popup states should stay simple:

```text
Good deterministic extraction -> preview
Low confidence + AI success -> preview
AI fails but deterministic result is usable -> preview
No usable extraction -> "Open a job listing to save it"
Backend error -> Retry
```

Show a loader while AI extraction is running.

## Security

- Never send cookies or auth tokens to the AI model
- Never send full raw HTML if sanitized text is enough
- Keep Gemini API key server-side only
- Rate limit `/api/extension/extract-job`
- Require authenticated JobOS session
- Validate all AI output as untrusted input

## Implementation Phases

### Phase 1: Snapshot and Confidence

- Add page snapshot builder in extension
- Add candidate panel detection
- Add confidence scoring to deterministic extraction
- Keep current save endpoint unchanged

### Phase 2: AI Endpoint

- Add Gemini client wrapper
- Add `/api/extension/extract-job`
- Add Zod validation and retry-on-invalid
- Add feature flag `AI_JOB_EXTRACT_ENABLED`

### Phase 3: Extension Integration

- Call AI endpoint only when confidence is low
- Merge AI result into existing popup preview
- Keep existing `/api/extension/jobs` save flow

### Phase 4: Hardening

- Add caching by URL/content hash
- Add extraction metadata logging
- Add portal regression fixtures for XING, StepStone, and generic pages
- Add manual debug view for snapshot/confidence during development

## Final Architecture

```text
Chrome extension
  -> dedicated scraper when known portal
  -> generic scraper when unknown portal
  -> confidence scoring
  -> AI extraction endpoint if needed
  -> existing save endpoint
  -> backend scoring and storage
```

Stagehand remains a future tool for interactive browser automation, not the default dynamic scraping path.
