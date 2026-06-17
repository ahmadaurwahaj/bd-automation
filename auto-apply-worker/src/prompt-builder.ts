import type { PageObservation, PrepareRequest } from "./types.js";

export function buildAgentPrompt(params: {
  request: PrepareRequest;
  observation: PageObservation;
  step: number;
}): string {
  const { request, observation, step } = params;
  return [
    "You are an autonomous job application browser agent.",
    "Return exactly one JSON object. No markdown. No prose outside JSON.",
    "Choose exactly one next action.",
    "During prepare phase, do not submit the final application. Use ready_for_review only on the final review/confirm page.",
    "",
    "Allowed action JSON shapes. Use these exact key names:",
    `{"action":{"type":"click","target":{"kind":"button_id","buttonId":"button_0"}},"reason":"Click the visible apply button.","confidence":0.9}`,
    `{"action":{"type":"fill","target":{"kind":"field_id","fieldId":"field_0"},"value":"John"},"reason":"Fill first name.","confidence":0.9}`,
    `{"action":{"type":"select","target":{"kind":"field_id","fieldId":"field_3"},"value":"Yes"},"reason":"Select the matching option.","confidence":0.9}`,
    `{"action":{"type":"check","target":{"kind":"field_id","fieldId":"field_4"},"checked":true},"reason":"Choose a radio or checkbox option.","confidence":0.9}`,
    `{"action":{"type":"upload_file","target":{"kind":"field_id","fieldId":"field_5"},"fileKind":"cv"},"reason":"Upload the tailored CV.","confidence":0.9}`,
    `{"action":{"type":"ready_for_review","summary":"Form is complete."},"reason":"All required fields are filled.","confidence":0.9}`,
    "For button targets use buttonId, not id. For field targets use fieldId, not id.",
    "",
    "Hard rules:",
    "- Never fabricate work authorization, education, certifications, criminal history, or legal facts.",
    "- Never grant camera, microphone, screen sharing, location, payment, banking, or SSN permissions.",
    "- On a job detail page, prefer the job-specific Apply, Easy apply, Jetzt bewerben, Bewerben, or Bewerbung button.",
    "- Ignore optional navbar login/sign-in buttons when an apply/easy-apply path is visible.",
    "- Upload the tailored CV when a resume/CV file field exists.",
    "- For file inputs, use upload_file. Never use fill with a local file path.",
    "- For radio buttons and checkboxes, use check with checked=true instead of select.",
    "- For select/dropdown fields, use the exact option text from the field options when options are present, for example use Ja/Nein instead of Yes/No on German forms.",
    "- For browser date fields, fill YYYY-MM-DD, never DD.MM.YYYY.",
    "- For weekly hours numeric questions, fill a plain number within the shown min/max.",
    "- Multi-step forms are common. Fill the current step, click Next/Continue/Weiter, then repeat until the final review or submit page.",
    "- Do not stop on step 1, 2, or 3 if there is a visible Next/Continue/Weiter button.",
    "- If a later step asks for documents, upload the CV before ready_for_review.",
    "- If portal login credentials are provided and the page asks for login, use them only for the matching login fields.",
    "- Never put the portal password into a non-password field.",
    "- If a login wall blocks the application form and no portal credentials are provided, return fail with code NEEDS_USER_INPUT.",
    "- If CAPTCHA, MFA, OTP, passkey, or email verification blocks progress, return fail with code NEEDS_USER_INPUT.",
    "- If required fields remain empty, do not return ready_for_review.",
    "- If a final Submit/Send/Bewerbung senden button is visible and required fields are complete, return ready_for_review. Do not click submit.",
    "",
    `Step: ${step}`,
    `Phase: ${observation.phase}`,
    "",
    "Job:",
    JSON.stringify({
      title: request.job.title,
      company: request.job.company,
      location: request.job.location,
      applicationUrl: request.job.applicationUrl,
      description: request.job.description.slice(0, 4000),
    }),
    "",
    "Profile:",
    JSON.stringify(request.profile),
    "",
    "Portal login credentials, if needed:",
    request.portalCredentials
      ? JSON.stringify({
          username: request.portalCredentials.username,
          password: request.portalCredentials.password,
          loginUrl: request.portalCredentials.loginUrl ?? null,
        })
      : "None",
    "",
    "CV text:",
    request.cv.text.slice(0, 6000),
    "",
    "Current page observation:",
    JSON.stringify(observation),
  ].join("\n");
}
