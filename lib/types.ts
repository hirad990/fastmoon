export type QuestionType = "mcq" | "short" | "essay";

export interface ExamQuestion {
  id?: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correct_answer?: string;
  accepted_answers?: string[];
  points: number;
  required: boolean;
}

export interface ExamSummary {
  id: string;
  title: string;
  description: string;
  slug: string;
  duration_minutes: number;
  is_published: boolean;
  collect_phone: boolean;
  collect_national_id: boolean;
  question_count: number;
  submission_count: number;
  created_at: string;
}

export interface PublicExam {
  id: string;
  title: string;
  description: string;
  slug: string;
  duration_minutes: number;
  collect_phone: boolean;
  collect_national_id: boolean;
  questions: Array<{
    id: string;
    type: QuestionType;
    prompt: string;
    options: string[];
    points: number;
    required: boolean;
  }>;
}

export interface SubmissionSummary {
  id: string;
  full_name: string;
  phone: string | null;
  score: number;
  max_score: number;
  status: "pending_review" | "reviewed" | "auto_graded";
  submitted_at: string;
  answers: Array<{ question_id: string; prompt: string; type: QuestionType; answer: string; points: number }>;
}
