import { z } from "zod";

const targetSchema = z.union([
  z.object({ kind: z.literal("field_id"), fieldId: z.string().min(1) }),
  z.object({ kind: z.literal("button_id"), buttonId: z.string().min(1) }),
  z.object({ kind: z.literal("selector"), selector: z.string().min(1) }),
]);

export const agentActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("navigate"), url: z.string().url() }),
  z.object({ type: z.literal("click"), target: targetSchema }),
  z.object({ type: z.literal("fill"), target: targetSchema, value: z.string() }),
  z.object({ type: z.literal("select"), target: targetSchema, value: z.string() }),
  z.object({ type: z.literal("check"), target: targetSchema, checked: z.boolean() }),
  z.object({ type: z.literal("upload_file"), target: targetSchema, fileKind: z.enum(["cv", "cover_letter"]) }),
  z.object({ type: z.literal("wait"), ms: z.number().int().min(250).max(10000) }),
  z.object({ type: z.literal("switch_tab"), index: z.number().int().min(0) }),
  z.object({ type: z.literal("close_tab"), index: z.number().int().min(0) }),
  z.object({ type: z.literal("scroll"), direction: z.enum(["up", "down"]), amount: z.number().int().optional() }),
  z.object({ type: z.literal("observe") }),
  z.object({ type: z.literal("ready_for_review"), summary: z.string() }),
  z.object({ type: z.literal("submit") }),
  z.object({
    type: z.literal("finish"),
    result: z.enum(["APPLIED", "FAILED", "EXPIRED", "CAPTCHA", "LOGIN_ISSUE", "NEEDS_USER_INPUT", "STUCK"]),
    confirmationRef: z.string().optional(),
    message: z.string().optional(),
  }),
  z.object({
    type: z.literal("fail"),
    code: z.enum(["FAILED", "EXPIRED", "CAPTCHA", "LOGIN_ISSUE", "NEEDS_USER_INPUT", "STUCK"]),
    message: z.string(),
  }),
]);

export const agentStepResponseSchema = z.object({
  action: agentActionSchema,
  reason: z.string(),
  confidence: z.number().min(0).max(1),
  expectedOutcome: z.string().optional(),
});

export type AgentAction = z.infer<typeof agentActionSchema>;
export type AgentStepResponse = z.infer<typeof agentStepResponseSchema>;
