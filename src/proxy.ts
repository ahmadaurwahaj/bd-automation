import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authConfig } from "./auth.config";

// Lightweight auth (no Prisma) — safe for Edge Runtime.
// authConfig.callbacks.authorized handles all redirect logic.
const { auth } = NextAuth(authConfig);

// Must be a function declaration so Next.js 16 AST analysis detects it.
export async function proxy(request: NextRequest) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (auth as any)(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
