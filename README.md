# JobOS

JobOS is a Next.js app for managing saved jobs, CV tailoring, applications, follow-ups, and a Chrome extension that saves job listings from job portals into the logged-in user's JobOS account.

## Prerequisites

- Node.js and npm
- PostgreSQL running locally or reachable through `DATABASE_URL`
- Chrome or Chromium for testing the browser extension

## App Setup

1. Install app dependencies:

```bash
npm install
```

2. Create `.env.local` in the project root:

```bash
AUTH_SECRET="replace-with-a-random-secret"
API_KEY_ENCRYPTION_SECRET="replace-with-32-byte-secret"
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DATABASE"

# AI — job extraction and scoring
AI_JOB_EXTRACT_ENABLED="true"
AI_JOB_SCORING_ENABLED="true"
GEMINI_API_KEY="replace-with-gemini-key"
GEMINI_JOB_EXTRACT_MODEL="gemini-3.1-flash-lite"
GEMINI_JOB_SCORING_MODEL="gemini-3.1-flash-lite"

# Stagehand + Browserbase — automated applications (cloud browser + Model Gateway)
STAGEHAND_ENV="BROWSERBASE"
STAGEHAND_MODEL="google/gemini-3.1-flash-lite"
BROWSERBASE_API_KEY="replace-with-browserbase-api-key"
BROWSERBASE_PROJECT_ID="replace-with-browserbase-project-id"

# Inngest — background job queue (get keys from https://app.inngest.com)
INNGEST_EVENT_KEY="replace-with-inngest-event-key"
INNGEST_SIGNING_KEY="replace-with-inngest-signing-key"
```

3. Start PostgreSQL and make sure the database in `DATABASE_URL` exists.

4. Apply migrations and generate the Prisma client:

```bash
npx prisma migrate dev
npx prisma generate
```

5. Seed the development user/profile:

```bash
npx prisma db seed
```

6. Start the dev servers — two terminals are required:

**Terminal 1 — Next.js app:**
```bash
npm run dev
```

**Terminal 2 — Inngest background job runner:**
```bash
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

The Inngest CLI connects to your app and runs background jobs (automated applications) locally. No Inngest account needed in development.

7. Open the app:

```text
http://localhost:3000
```

If you change Prisma schema, migrations, generated client, or root config and the dev server behaves strangely, stop the server and clear the Next cache:

```bash
rm -rf .next
npx prisma generate
npm run dev
```

## Browser Extension Setup

The Chrome extension is a separate Vite package under `browser-extension`.

1. Install extension dependencies:

```bash
cd browser-extension
npm install
```

2. Build the extension:

```bash
npm run build
```

This creates the unpacked Chrome extension in:

```text
browser-extension/dist
```

3. Load it in Chrome:

- Open `chrome://extensions`
- Enable `Developer mode`
- Click `Load unpacked`
- Select the `browser-extension/dist` folder

4. Test the extension:

- Keep the JobOS app running at `http://localhost:3000`
- Log in to JobOS in the same Chrome profile
- Open a supported job listing page, for example XING or StepStone
- Click the JobOS extension icon
- Confirm the preview shows the current job
- Click `Save to JobOS`
- Use `View in JobOS` to open the saved job in the app

For extension development, rebuild after code changes:

```bash
cd browser-extension
npm run build
```

Then reload the extension from `chrome://extensions`.

## Useful Commands

```bash
npm run lint
npm run build
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

Extension commands:

```bash
cd browser-extension
npm run typecheck
npm run build
```
