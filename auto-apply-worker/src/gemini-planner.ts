import { GoogleGenAI } from "@google/genai";
import { agentStepResponseSchema, type AgentStepResponse } from "./action-schema.js";

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Gemini returned an empty response.");
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Gemini response did not contain JSON.");
  return JSON.parse(match[0]);
}

function responseText(response: { text?: string | (() => string) }): string {
  if (typeof response.text === "function") return response.text();
  return response.text ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeTarget(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const kind = value.kind;
  const id = value.id ?? value.fieldId ?? value.buttonId ?? value.selector;

  if ((kind === "field" || kind === "field_id") && typeof id === "string") {
    return { kind: "field_id", fieldId: id };
  }
  if ((kind === "button" || kind === "button_id") && typeof id === "string") {
    return { kind: "button_id", buttonId: id };
  }
  if (kind === "selector" && typeof id === "string") {
    return { kind: "selector", selector: id };
  }
  return value;
}

function normalizeAgentStep(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const actionValue = value.action;
  const action = typeof actionValue === "string"
    ? { ...value, type: actionValue }
    : isRecord(actionValue)
      ? { ...actionValue }
      : actionValue;

  if (!isRecord(action)) return value;

  const target = action.target ?? value.target;
  const normalizedAction = {
    ...action,
    ...(target ? { target: normalizeTarget(target) } : {}),
  };

  return {
    ...value,
    action: normalizedAction,
    reason: typeof value.reason === "string" ? value.reason : "Gemini selected the next browser action.",
    confidence: typeof value.confidence === "number" ? value.confidence : 0.5,
  };
}

function parseAgentStep(value: unknown): AgentStepResponse {
  return agentStepResponseSchema.parse(normalizeAgentStep(value));
}

export class GeminiPlanner {
  private readonly ai: GoogleGenAI;

  constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async plan(prompt: string): Promise<AgentStepResponse> {
    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const firstText = responseText(response);
    try {
      return parseAgentStep(extractJson(firstText));
    } catch (error) {
      const repair = await this.ai.models.generateContent({
        model: this.model,
        contents:
          "Repair this response into valid JSON matching this exact schema. Return JSON only.\n" +
          "Schema examples:\n" +
          `{"action":{"type":"click","target":{"kind":"button_id","buttonId":"button_0"}},"reason":"Click the visible apply button.","confidence":0.9}\n` +
          `{"action":{"type":"fill","target":{"kind":"field_id","fieldId":"field_0"},"value":"John"},"reason":"Fill first name.","confidence":0.9}\n` +
          `{"action":{"type":"ready_for_review","summary":"Form is complete."},"reason":"All required fields are filled.","confidence":0.9}\n\n` +
          `Validation error: ${error instanceof Error ? error.message : String(error)}\n\n` +
          `Original response:\n${firstText}`,
        config: { responseMimeType: "application/json" },
      });
      return parseAgentStep(extractJson(responseText(repair)));
    }
  }
}
