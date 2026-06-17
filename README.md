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

# Auto-apply — local Gemini + Playwright worker
AUTO_APPLY_WORKER_URL="http://localhost:4100"
AUTO_APPLY_WORKER_TOKEN="replace-with-worker-token"
AUTO_APPLY_WORKER_PORT="4100"
AUTO_APPLY_MODEL="gemini-3.1-flash-lite"
AUTO_APPLY_HEADLESS="false"
AUTO_APPLY_MAX_STEPS="60"
AUTO_APPLY_STEP_TIMEOUT_MS="20000"
AUTO_APPLY_REVIEW_TTL_MINUTES="10"

# Inngest — background job queue
# Optional for local development when using `inngest-cli dev`.
# Required when using Inngest Cloud.
INNGEST_EVENT_KEY="replace-with-inngest-event-key"
INNGEST_SIGNING_KEY="replace-with-inngest-signing-key"
```

`AUTO_APPLY_WORKER_TOKEN` is not issued by a third-party service. It is a shared secret between the Next.js app and the local worker. Generate any strong random value and use the same value in both processes:

```bash
openssl rand -hex 32
```

For local visible browser automation, keep `AUTO_APPLY_HEADLESS="false"`. Set it to `"true"` only when you want the worker to run without opening a browser window.

3. Install the Playwright browser if it is not already installed:

```bash
npx playwright install chromium
```

4. Start PostgreSQL and make sure the database in `DATABASE_URL` exists.

5. Apply migrations and generate the Prisma client:

```bash
npx prisma migrate dev
npx prisma generate
```

6. Seed the development user/profile:

```bash
npx prisma db seed
```

7. Start the app, Inngest, and the local worker — three terminals are required:

**Terminal 1 — Next.js app:**
```bash
npm run dev
```

**Terminal 2 — Inngest background job runner:**
```bash
npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
```

The Inngest CLI connects to your app and runs background jobs locally. No Inngest account is needed in development.

**Terminal 3 — local auto-apply worker:**
```bash
npm run auto-apply:worker
```

The worker listens on `AUTO_APPLY_WORKER_PORT` and opens Playwright browser sessions only when the app sends an auto-apply prepare request. The Next.js app reaches it through `AUTO_APPLY_WORKER_URL`, and both sides must use the same `AUTO_APPLY_WORKER_TOKEN` when the token is set.

8. Open the app:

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
npm run auto-apply:worker
npm run auto-apply:worker:typecheck
```

Extension commands:

```bash
cd browser-extension
npm run typecheck
npm run build
```
