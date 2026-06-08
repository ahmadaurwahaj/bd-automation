interface GeminiTextOptions {
  prompt: string;
  modelEnvVar?: string;
  defaultModel: string;
  signal?: AbortSignal;
}

export async function generateGeminiJsonText({ prompt, modelEnvVar, defaultModel, signal }: GeminiTextOptions) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const configuredModel = modelEnvVar ? process.env[modelEnvVar] : null;
  const model = (configuredModel || defaultModel).replace(/^models\//, "");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body?.error?.message === "string" ? body.error.message : "Gemini request failed";
    throw new Error(message);
  }

  const text = body?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text)
    .filter(Boolean)
    .join("\n");

  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}
