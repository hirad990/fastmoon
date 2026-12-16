import type { PublicExam, QuestionType, SubmissionSummary } from "@/lib/types";

export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function parseArray(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

/** Normalize API values before rendering so non-array responses never reach .map(). */
export function asArray<T>(value: unknown, fields: string[] = []): T[] {
  const parsed = parseArray(value);
  if (Array.isArray(parsed)) return parsed as T[];

  const record = asRecord(parsed);
  const preferred = [...fields, "items", "documents", "rows", "data"];
  for (const key of preferred) {
    const candidate = parseArray(record[key]);
    if (Array.isArray(candidate)) return candidate as T[];
  }

  const values = Object.values(record);
  if (values.length > 0 && values.every((item) => item !== null && typeof item === "object")) {
    return values as T[];
  }
  if (fields.includes("options") && values.length > 0) return values as T[];
  return [];
}

export function normalizeSubmissions(value: unknown): SubmissionSummary[] {
  const root = asRecord(value);
  const rows = asArray<unknown>(root.submissions ?? value, ["submissions"]);
  return rows.map((raw) => {
    const item = asRecord(raw);
    return {
      ...item,
      answers: asArray(item.answers, ["answers"]),
      score: Number(item.score ?? 0),
      max_score: Number(item.max_score ?? 0),
    } as unknown as SubmissionSummary;
  });
}

export function normalizePublicExam(value: unknown): PublicExam {
  const root = asRecord(value);
  const source = asRecord(root.exam ?? root.data ?? value);
  const rawQuestions = asArray<unknown>(source.questions, ["questions"]);
  const questions = rawQuestions.map((raw, index) => {
    const question = asRecord(raw);
    const rawType = question.type;
    const type: QuestionType = rawType === "mcq" || rawType === "short" || rawType === "essay"
      ? rawType
      : "essay";
    return {
      id: String(question.id ?? "question-" + (index + 1)),
      type,
      prompt: String(question.prompt ?? ""),
      options: asArray<string>(question.options, ["options"]),
      points: Number(question.points ?? 0),
      required: question.required === true || question.required === 1 || question.required === "1" || question.required === "true",
    };
  });

  return {
    id: String(source.id ?? ""),
    title: String(source.title ?? ""),
    description: String(source.description ?? ""),
    slug: String(source.slug ?? ""),
    duration_minutes: Number(source.duration_minutes ?? 0),
    collect_phone: source.collect_phone === true || source.collect_phone === 1 || source.collect_phone === "1",
    collect_national_id: source.collect_national_id === true || source.collect_national_id === 1 || source.collect_national_id === "1",
    questions,
  };
}
