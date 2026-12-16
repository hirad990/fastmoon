export type FastMoonRole = "admin" | "support" | "member";
export type FastMoonAccountType = "exam_maker" | "candidate";

export interface FastMoonUser {
  $id: string;
  name: string;
  email: string;
  labels?: string[];
  prefs?: Record<string, unknown> & { account_type?: FastMoonAccountType };
}

const ROLE_META: Record<FastMoonRole, { label: string; description: string }> = {
  admin: { label: "مدیر", description: "دسترسی مدیریتی سامانه" },
  support: { label: "پشتیبان", description: "رسیدگی به درخواست‌های پشتیبانی" },
  member: { label: "کاربر", description: "حساب FastMoon" },
};

export function getFastMoonRole(user: Pick<FastMoonUser, "labels"> | null | undefined): FastMoonRole {
  const labels = Array.isArray(user?.labels) ? user.labels : [];
  if (labels.includes("admin")) return "admin";
  if (labels.includes("support")) return "support";
  return "member";
}

export function getFastMoonAccountType(user: Pick<FastMoonUser, "$id" | "prefs"> | null | undefined): FastMoonAccountType {
  const value = user?.prefs?.account_type;
  if (value === "candidate" || value === "exam_maker") return value;
  // Backward compatibility: existing accounts keep their previous exam-maker access.
  return "exam_maker";
}

export function getAccountTypeLabel(type: FastMoonAccountType): string {
  return type === "exam_maker" ? "آزمون‌ساز" : "شرکت‌کننده";
}

export function getAccountHomePath(user: Pick<FastMoonUser, "$id" | "prefs"> | null | undefined): string {
  return getFastMoonAccountType(user) === "exam_maker" ? "/dashboard/" : "/profile/";
}

export function getRoleLabel(role: FastMoonRole): string {
  return ROLE_META[role].label;
}

export function getRoleDescription(role: FastMoonRole): string {
  return ROLE_META[role].description;
}
