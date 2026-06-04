import { NextResponse } from "next/server";

const allowedWebOrigins = new Set([
  "http://localhost:3000",
  "https://localhost:3000",
]);

export function extensionCorsHeaders(request: Request) {
  const origin = request.headers.get("origin");
  const headers = new Headers();

  if (origin && (origin.startsWith("chrome-extension://") || allowedWebOrigins.has(origin))) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Vary", "Origin");
  }

  headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");

  return headers;
}

export function extensionJson(request: Request, body: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body, init);
  extensionCorsHeaders(request).forEach((value, key) => response.headers.set(key, value));
  return response;
}

export function extensionOptions(request: Request) {
  return new Response(null, { status: 204, headers: extensionCorsHeaders(request) });
}
