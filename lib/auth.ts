import { account } from "@/lib/appwrite";
import { clearToken, saveToken } from "@/lib/api";
import type { FastMoonUser } from "@/lib/roles";

export async function getSessionUser(): Promise<FastMoonUser | null> {
  try {
    const user = await account.get();
    saveToken();
    return user as FastMoonUser;
  } catch {
    clearToken();
    return null;
  }
}

export function notifyAuthChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("fastmoon:auth-changed"));
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // The session may already have expired or been removed.
  }
  clearToken();
  notifyAuthChanged();
}
