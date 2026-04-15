import path from "path";
import fs from "fs/promises";

export function userDataDir(userId: string) {
  return path.join(process.cwd(), "data", "users", userId);
}

export async function ensureOutputDir(userId: string): Promise<string> {
  const dir = path.join(userDataDir(userId), "output");
  await fs.mkdir(dir, { recursive: true });
  return dir;
}
