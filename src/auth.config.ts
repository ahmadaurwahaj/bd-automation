import type { NextAuthConfig } from "next-auth";

/**
 * Lightweight auth config — NO Prisma imports.
 * Safe to use in Next.js middleware (Edge Runtime).
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = nextUrl;

      const isAppRoute =
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/evaluate") ||
        pathname.startsWith("/tracker") ||
        pathname.startsWith("/pipeline") ||
        pathname.startsWith("/reports") ||
        pathname.startsWith("/scan") ||
        pathname.startsWith("/batch") ||
        pathname.startsWith("/interview-prep") ||
        pathname.startsWith("/settings");

      // Redirect unauthenticated users to /login
      if (isAppRoute && !isLoggedIn) return false;

      // Redirect logged-in users away from auth pages → dashboard
      if ((pathname === "/login" || pathname === "/signup") && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
