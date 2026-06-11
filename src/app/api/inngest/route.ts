// src/app/api/inngest/route.ts
import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { prepareApplicationJob } from "@/lib/apply/jobs/prepare-application-job";
import { submitApplicationJob } from "@/lib/apply/jobs/submit-application-job";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [prepareApplicationJob, submitApplicationJob],
});
