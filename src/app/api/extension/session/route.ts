import { auth } from "@/auth";
import { extensionJson, extensionOptions } from "@/lib/extension/cors";

export async function OPTIONS(request: Request) {
  return extensionOptions(request);
}

export async function GET(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return extensionJson(request, { authenticated: false }, { status: 401 });
  }

  return extensionJson(request, {
    authenticated: true,
    user: {
      id: session.user.id,
      email: session.user.email ?? null,
    },
  });
}
