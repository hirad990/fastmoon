export type FastMoonRole = "admin" | "support" | "member";

export interface FastMoonUser {
  $id: string;
  name: string;
  email: string;
  labels?: string[];
  prefs?: Record<string, unknown>;
}

const ROLE_META: Record<FastMoonRole, { label: string; description: string }> = {
  admin: { label: "مدیر", description: "دسترسی مدیریت آزمون‌ها و تنظیمات حساب" },
  support: { label: "پشتیبان", description: "رسیدگی به درخواست‌های پشتیبانی" },
  member: { label: "کاربر", description: "دسترسی پایه به حساب و پشتیبانی" },
};

export function getFastMoonRole(user: Pick<FastMoonUser, "labels"> | null | undefined): FastMoonRole {
  const labels = Array.isArray(user?.labels) ? user.labels : [];
  if (labels.includes("admin")) return "admin";
  if (labels.includes("support")) return "support";
  return "member";
}

export function getRoleLabel(role: FastMoonRole): string {
  return ROLE_META[role].label;
}

export function getRoleDescription(role: FastMoonRole): string {
  return ROLE_META[role].description;
}
