"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, getStoredToken } from "@/lib/api";
import { account } from "@/lib/appwrite";
import { getSessionUser, logoutSession } from "@/lib/auth";
import { getFastMoonAccountType } from "@/lib/roles";
import { asArray, asRecord, normalizeSubmissions } from "@/lib/normalizers";
import type { ExamQuestion, ExamSummary, QuestionType, SubmissionSummary } from "@/lib/types";

const initialQuestion = (): ExamQuestion => ({
  type: "mcq",
  prompt: "",
  options: ["گزینه اول", "گزینه دوم", "گزینه سوم", "گزینه چهارم"],
  correct_answer: "گزینه اول",
  points: 1,
  required: true,
});

function SubmissionReviewCard({
  submission,
  token,
  onScored,
}: {
  submission: SubmissionSummary;
  token: string;
  onScored: (result: { score: number; max_score: number; status: string }) => void;
}) {
  const answers = asArray<SubmissionSummary["answers"][number]>(submission.answers, ["answers"]);
  const essayAnswers = answers.filter((answer) => answer.type === "essay");
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(essayAnswers.map((answer) => [answer.question_id, "0"])),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function saveGrades() {
    setBusy(true);
    setMessage("");
    try {
      const result = await apiRequest<{ score: number; max_score: number; status: string }>(
        `/submissions/${submission.id}/grade`,
        {
          method: "POST",
          body: JSON.stringify({
            marks: essayAnswers.map((answer) => ({
              question_id: answer.question_id,
              score: Number(marks[answer.question_id] ?? 0),
            })),
          }),
        },
        token,
      );
      onScored(result);
      setMessage("نمره‌های تشریحی ثبت شدند.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "ثبت نمره انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="submission-review-card">
      <div className="submission-review-head">
        <div>
          <strong>{submission.full_name}</strong>
          <small>{new Date(submission.submitted_at).toLocaleString("fa-IR")}{submission.phone ? ` · ${submission.phone}` : ""}</small>
        </div>
        <div className="submission-score">
          <strong>{submission.score} / {submission.max_score}</strong>
          <small>{submission.status === "pending_review" ? "نیازمند بررسی" : submission.status === "reviewed" ? "بررسی‌شده" : "نمره‌دهی خودکار"}</small>
        </div>
      </div>
      <div className="answer-preview">
        {answers.map((answer) => (
          <div className="submission-answer" key={answer.question_id}>
            <b>{answer.prompt}</b>
            <p>{answer.answer || "بدون پاسخ"}</p>
            {answer.type === "essay" && (
              <label className="field grade-field">
                <span>نمره تشریحی <small>از {answer.points}</small></span>
                <input
                  type="number"
                  min="0"
                  max={answer.points}
                  step="0.25"
                  value={marks[answer.question_id] ?? "0"}
                  onChange={(event) => setMarks((current) => ({ ...current, [answer.question_id]: event.target.value }))}
                  disabled={submission.status === "reviewed"}
                />
              </label>
            )}
          </div>
        ))}
      </div>
      {essayAnswers.length > 0 && submission.status !== "reviewed" && (
        <div className="grade-actions">
          <button className="mini-action mini-primary" type="button" onClick={saveGrades} disabled={busy}>
            {busy ? "در حال ثبت…" : "ثبت نمره تشریحی"}
          </button>
          {message && <small>{message}</small>}
        </div>
      )}
      {submission.status === "reviewed" && <small className="graded-note">نمره نهایی ثبت شده است.</small>}
      {message && submission.status !== "reviewed" && <small className="grade-message">{message}</small>}
    </article>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("0");
  const [collectPhone, setCollectPhone] = useState(false);
  const [collectNationalId, setCollectNationalId] = useState(false);
  const [questions, setQuestions] = useState<ExamQuestion[]>([initialQuestion()]);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const loadExams = useCallback(async (auth: string) => {
    const result = await apiRequest<unknown>("/exams", {}, auth);
    const root = asRecord(result);
    const list = asArray<ExamSummary>(root.exams ?? result, ["exams"]);
    setExams(list);
    return list;
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      const user = await getSessionUser();
      if (!active) return;
      if (!user) {
        setLoading(false);
        router.replace("/login/");
        return;
      }
      if (getFastMoonAccountType(user) !== "exam_maker") {
        setLoading(false);
        router.replace("/profile/");
        return;
      }

      const auth = getStoredToken() || "appwrite-session";
      setToken(auth);
      try {
        await loadExams(auth);
      } catch (reason) {
        if (!active) return;
        setError(reason instanceof Error ? reason.message : "دریافت آزمون‌ها ممکن نشد.");
        if (reason && typeof reason === "object" && "status" in reason && (reason as { status: number }).status === 401) {
          await logoutSession();
          router.replace("/login/");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, [loadExams, router]);

  async function logout() {
    await logoutSession();
    router.replace("/login/");
  }

  function updateQuestion(index: number, patch: Partial<ExamQuestion>) {
    setQuestions((current) => current.map((question, itemIndex) => itemIndex === index ? { ...question, ...patch } : question));
  }

  function changeType(index: number, type: QuestionType) {
    const current = questions[index];
    if (!current) return;
    const next: ExamQuestion = {
      ...current,
      type,
      correct_answer: "",
      accepted_answers: [],
      options: type === "mcq" ? ["گزینه اول", "گزینه دوم", "گزینه سوم", "گزینه چهارم"] : [],
    };
    if (type === "mcq") next.correct_answer = "گزینه اول";
    setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? next : item));
  }

  async function createExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError("");
    setCreating(true);
    try {
      const normalized = questions.map((question) => ({
        ...question,
        prompt: question.prompt.trim(),
        options: question.type === "mcq" ? asArray<string>(question.options, ["options"]).map((value) => value.trim()) : [],
        accepted_answers: question.type === "short"
          ? asArray<string>(question.accepted_answers, ["accepted_answers"]).map((value) => value.trim()).filter(Boolean)
          : [],
      }));
      const created = await apiRequest<{ exam?: ExamSummary }>("/exams", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          duration_minutes: Number(duration),
          collect_phone: collectPhone,
          collect_national_id: collectNationalId,
          questions: normalized,
        }),
      }, token);
      const newExam = created?.exam;
      if (!newExam?.id) throw new Error("آزمون ساخته شد اما شناسه آن در پاسخ سرور وجود ندارد.");
      setTitle("");
      setDescription("");
      setDuration("0");
      setCollectPhone(false);
      setCollectNationalId(false);
      setQuestions([initialQuestion()]);
      await loadExams(token);
      setSelectedExam(newExam.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ساخت آزمون انجام نشد.");
    } finally {
      setCreating(false);
    }
  }

  async function publishExam(id: string) {
    if (!token) return;
    setError("");
    try {
      await apiRequest(`/exams/${id}/publish`, { method: "POST" }, token);
      await loadExams(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "انتشار آزمون انجام نشد.");
    }
  }

  async function showSubmissions(id: string) {
    if (!token) return;
    if (selectedExam === id) {
      setSelectedExam(null);
      return;
    }
    setSelectedExam(id);
    setLoadingSubmissions(true);
    setSubmissions([]);
    try {
      const result = await apiRequest<unknown>(`/exams/${id}/submissions`, {}, token);
      setSubmissions(normalizeSubmissions(result));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "دریافت پاسخ‌ها انجام نشد.");
    } finally {
      setLoadingSubmissions(false);
    }
  }

  async function copyLink(slug: string) {
    const link = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/exam/?code=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(link);
      setError("لینک آزمون کپی شد.");
    } catch {
      setError("کپی خودکار ممکن نشد؛ این لینک را دستی کپی کن: " + link);
    }
  }

  if (loading) {
    return <section className="dashboard-section"><div className="container loading-panel">در حال بارگذاری پنل…</div></section>;
  }

  return (
    <section className="dashboard-section">
      <div className="container dashboard-container">
        <div className="dashboard-heading">
          <div>
            <div className="eyebrow eyebrow-muted">FASTMOON / DASHBOARD</div>
            <h1>پنل مدیریت <span>آزمون‌ها</span></h1>
            <p>آزمون تازه بساز، آن را منتشر کن و پاسخ‌ها را در همین‌جا بررسی کن.</p>
          </div>
          <div className="dashboard-heading-actions">
            <Link className="button button-quiet" href="/profile/"><i className="fa-solid fa-user-gear" aria-hidden="true" /> پروفایل</Link>
            <button className="button button-quiet" onClick={logout}><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /> خروج از حساب</button>
          </div>
        </div>
        {error && <div className={error.includes("کپی شد") ? "form-success" : "form-alert"} role="status">{error}<button onClick={() => setError("")}>×</button></div>}
        <div className="dashboard-grid">
          <section className="panel create-panel">
            <div className="panel-heading">
              <div><span className="overline">NEW ASSESSMENT</span><h2>ساخت آزمون جدید</h2></div>
              <span className="panel-symbol"><i className="fa-solid fa-plus" aria-hidden="true" /></span>
            </div>
            <form onSubmit={createExam} className="form-stack">
              <label className="field"><span>عنوان آزمون</span><input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={3} maxLength={160} placeholder="مثلاً آزمون فصل اول علوم" /></label>
              <label className="field"><span>توضیحات کوتاه <small>اختیاری</small></span><textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} placeholder="دستورالعمل یا توضیح آزمون…" /></label>
              <label className="field"><span>مدت آزمون (دقیقه)</span><input type="number" min="0" max="600" value={duration} onChange={(event) => setDuration(event.target.value)} /><small>عدد صفر یعنی بدون محدودیت زمانی در رابط آزمون.</small></label>
              <div className="privacy-options">
                <div className="privacy-title">اطلاعات شرکت‌کننده</div>
                <label className="check-line"><input type="checkbox" checked={collectPhone} onChange={(event) => setCollectPhone(event.target.checked)} /><span>دریافت شماره تلفن</span></label>
                <label className="check-line"><input type="checkbox" checked={collectNationalId} onChange={(event) => setCollectNationalId(event.target.checked)} /><span>دریافت کدملی (اختیاری و هش‌شده)</span></label>
                <p>این موارد به‌صورت پیش‌فرض خاموش‌اند. فقط اطلاعات واقعاً ضروری را درخواست کن.</p>
              </div>
              <div className="question-builder-heading">
                <div><strong>سؤال‌ها</strong><small>{questions.length} سؤال</small></div>
                <button type="button" className="text-button" onClick={() => setQuestions((items) => [...items, initialQuestion()])}><i className="fa-solid fa-plus" aria-hidden="true" /> افزودن سؤال</button>
              </div>
              {questions.map((question, index) => {
                const options = asArray<string>(question.options, ["options"]);
                const acceptedAnswers = asArray<string>(question.accepted_answers, ["accepted_answers"]);
                return (
                  <div className="question-editor" key={index}>
                    <div className="question-editor-top"><span>سؤال {String(index + 1).padStart(2, "0")}</span><button type="button" className="remove-button" disabled={questions.length === 1} onClick={() => setQuestions((items) => items.filter((_, itemIndex) => itemIndex !== index))}>حذف</button></div>
                    <label className="field"><span>متن سؤال</span><textarea rows={2} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} required placeholder="صورت سؤال را وارد کن…" /></label>
                    <label className="field"><span>نوع سؤال</span><select value={question.type} onChange={(event) => changeType(index, event.target.value as QuestionType)}><option value="mcq">چهارگزینه‌ای</option><option value="short">پاسخ کوتاه</option><option value="essay">تشریحی</option></select></label>
                    {question.type === "mcq" && (
                      <div className="option-editor">
                        {options.map((option, optionIndex) => (
                          <div className="option-input" key={optionIndex}>
                            <input aria-label={`گزینه ${optionIndex + 1}`} value={option} onChange={(event) => {
                              const nextOptions = [...options];
                              const wasCorrect = question.correct_answer === options[optionIndex];
                              nextOptions[optionIndex] = event.target.value;
                              updateQuestion(index, { options: nextOptions, correct_answer: wasCorrect ? event.target.value : question.correct_answer });
                            }} required placeholder={`گزینه ${optionIndex + 1}`} />
                            <label title="پاسخ صحیح"><input type="radio" name={`correct-${index}`} checked={question.correct_answer === option} onChange={() => updateQuestion(index, { correct_answer: option })} /> صحیح</label>
                          </div>
                        ))}
                      </div>
                    )}
                    {question.type === "short" && (
                      <label className="field">
                        <span>پاسخ‌های قابل‌قبول <small>با | جدا کن</small></span>
                        <input value={acceptedAnswers.join(" | ")} onChange={(event) => updateQuestion(index, { accepted_answers: event.target.value.split("|").map((part) => part.trim()) })} placeholder="مثلاً انرژی | انرژی‌ها" />
                      </label>
                    )}
                    <div className="question-editor-bottom">
                      <label className="field points-field"><span>نمره</span><input type="number" min="0.25" max="100" step="0.25" value={question.points} onChange={(event) => updateQuestion(index, { points: Number(event.target.value) })} required /></label>
                      <label className="check-line"><input type="checkbox" checked={question.required} onChange={(event) => updateQuestion(index, { required: event.target.checked })} /><span>پاسخ اجباری</span></label>
                    </div>
                    {question.type === "essay" && <p className="hint-line">این سؤال پس از ارسال، برای نمره‌دهی دستی در پنل نمایش داده می‌شود.</p>}
                  </div>
                );
              })}
              <button type="submit" className="button button-primary button-full button-large" disabled={creating}>{creating ? "در حال ساخت…" : "ذخیره آزمون"} <i className="fa-solid fa-arrow-left" aria-hidden="true" /></button>
            </form>
          </section>

          <section className="panel exam-list-panel">
            <div className="panel-heading"><div><span className="overline">YOUR LIBRARY</span><h2>آزمون‌های من</h2></div><span className="count-bubble">{exams.length}</span></div>
            {exams.length === 0 ? (
              <div className="empty-state"><span className="empty-moon"><i className="fa-solid fa-clipboard-list" aria-hidden="true" /></span><h3>هنوز آزمونی نساخته‌ای</h3><p>با فرم کناری اولین آزمونت را طراحی کن. بعد از ساخت می‌توانی آن را منتشر کنی.</p></div>
            ) : (
              <div className="exam-list">
                {exams.map((exam) => (
                  <article className="exam-row" key={exam.id}>
                    <div className="exam-row-main"><span className={exam.is_published ? "status-pill is-live" : "status-pill"}>{exam.is_published ? "منتشرشده" : "پیش‌نویس"}</span><h3>{exam.title}</h3><p>{exam.question_count} سؤال <i /> {exam.duration_minutes ? `${exam.duration_minutes} دقیقه` : "بدون محدودیت زمانی"}</p></div>
                    <div className="exam-row-actions">
                      {exam.is_published ? <button className="mini-action" onClick={() => copyLink(exam.slug)}><i className="fa-solid fa-link" aria-hidden="true" /> کپی لینک</button> : <button className="mini-action mini-primary" onClick={() => publishExam(exam.id)}><i className="fa-solid fa-paper-plane" aria-hidden="true" /> انتشار آزمون</button>}
                      <button className="mini-action" onClick={() => showSubmissions(exam.id)}><i className="fa-solid fa-inbox" aria-hidden="true" /> پاسخ‌ها ({exam.submission_count})</button>
                    </div>
                    {selectedExam === exam.id && (
                      <div className="submissions-box">
                        <div className="submissions-heading"><strong>پاسخ‌های دریافتی</strong><span>{submissions.length} شرکت‌کننده</span></div>
                        {loadingSubmissions
                          ? <p className="muted">در حال دریافت…</p>
                          : submissions.length === 0
                            ? <p className="muted">هنوز پاسخی برای این آزمون ثبت نشده است.</p>
                            : submissions.map((submission) => (
                              <SubmissionReviewCard
                                key={submission.id}
                                submission={submission}
                                token={token || ""}
                                onScored={(result) => setSubmissions((current) => current.map((item) => item.id === submission.id
                                  ? { ...item, score: result.score, max_score: result.max_score, status: result.status as SubmissionSummary["status"] }
                                  : item))}
                              />
                            ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
        <div className="dashboard-bottom-note"><span>i</span> پیش از انتشار، یک‌بار لینک آزمون را با یک آزمون آزمایشی بررسی کن. اطلاعات هویتی را فقط در صورت نیاز واقعی دریافت کن. <Link href="/support/">نیاز به راهنمایی داری؟</Link></div>
      </div>
    </section>
  );
}
