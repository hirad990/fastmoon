"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest, getStoredToken } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { normalizePublicExam } from "@/lib/normalizers";
import type { FastMoonUser } from "@/lib/roles";
import type { PublicExam } from "@/lib/types";

type Stage = "loading" | "identity" | "answers" | "submitted" | "error";
type IdentityMode = "guest" | "account";
type ExamResult = {
  id: string;
  exam_title?: string;
  full_name: string;
  score: number;
  max_score: number;
  status: string;
  submitted_at?: string;
  answers?: Array<{ question_id: string; prompt: string; type: string; answer: string; points: number }>;
  guest_token?: string | null;
};

function makeGuestToken(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function guestStorageKey(code: string): string {
  return `fastmoon_guest_result_${code}`;
}

export default function TakeExamPage() {
  const [stage, setStage] = useState<Stage>("loading");
  const [exam, setExam] = useState<PublicExam | null>(null);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(0);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExamResult | null>(null);
  const [currentUser, setCurrentUser] = useState<FastMoonUser | null>(null);
  const [identityMode, setIdentityMode] = useState<IdentityMode>("guest");

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      const code = new URLSearchParams(window.location.search).get("code") || "";
      if (!code) {
        setError("کد آزمون در لینک وجود ندارد.");
        setStage("error");
        return;
      }
      setSlug(code);
      try {
        const [publicData, user] = await Promise.all([
          apiRequest<unknown>(`/public/${encodeURIComponent(code)}`),
          getSessionUser(),
        ]);
        if (!active) return;
        const normalized = normalizePublicExam(publicData);
        if (!normalized.title || normalized.questions.length === 0) {
          throw new Error("ساختار اطلاعات آزمون معتبر نیست یا هنوز سؤالی برای آن ثبت نشده است.");
        }
        setExam(normalized);
        setRemaining(Math.max(0, normalized.duration_minutes * 60));
        setCurrentUser(user);
        if (user) {
          setName(user.name || "");
          setIdentityMode("account");
        }

        let existingResult: ExamResult | null = null;
        if (user) {
          // A signed-in account must never inherit a guest attempt from this browser.
          // Remove this exam's guest recovery token before looking up account history.
          window.localStorage.removeItem(guestStorageKey(code));
          try {
            const accountResult = await apiRequest<{ result: ExamResult }>(
              `/public/${encodeURIComponent(code)}/result`,
              {},
              getStoredToken() || "appwrite-session",
            );
            existingResult = accountResult?.result || null;
            if (existingResult) setIdentityMode("account");
          } catch {
            // The account may not have submitted this exam yet.
          }
        } else {
          const savedGuestToken = window.localStorage.getItem(guestStorageKey(code));
          if (savedGuestToken) {
            try {
              const guestResult = await apiRequest<{ result: ExamResult }>(
                `/public/${encodeURIComponent(code)}/result`,
                { headers: { "x-fastmoon-guest-token": savedGuestToken } },
              );
              existingResult = guestResult?.result || null;
              if (existingResult) setIdentityMode("guest");
            } catch {
              // No saved result for this browser; let the participant start a new attempt.
            }
          }
        }
        if (!active) return;
        if (existingResult) {
          setResult(existingResult);
          setName(existingResult.full_name || user?.name || "");
          setStage("submitted");
          return;
        }
        if (active) setStage("identity");
      } catch (reason) {
        if (!active) return;
        setError(reason instanceof Error ? reason.message : "آزمون پیدا نشد یا منتشر نشده است.");
        setStage("error");
      }
    };
    void initialize();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (stage !== "answers" || !exam?.duration_minutes) return;
    const timer = window.setInterval(() => setRemaining((value) => {
      if (value <= 1) {
        window.clearInterval(timer);
        setExpired(true);
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [stage, exam?.duration_minutes]);

  const totalPoints = useMemo(
    () => exam?.questions.reduce((sum, question) => sum + question.points, 0) || 0,
    [exam],
  );

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exam) return;
    if (identityMode === "account" && !currentUser) {
      setError("برای ادامه با حساب، ابتدا وارد FastMoon شو.");
      return;
    }
    setError("");
    setStage("answers");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exam || busy) return;
    if (identityMode === "guest" && name.trim().length < 2) {
      setError("نام و نام خانوادگی را وارد کن.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const guestToken = identityMode === "guest" ? makeGuestToken() : null;
      const response = await apiRequest<ExamResult>(
        `/public/${encodeURIComponent(slug)}/submissions`,
        {
          method: "POST",
          body: JSON.stringify({
            full_name: name.trim(),
            guest_token: guestToken || undefined,
            phone: exam.collect_phone ? phone.trim() : undefined,
            national_id: exam.collect_national_id ? nationalId.trim() : undefined,
            answers,
          }),
        },
        identityMode === "account" ? (getStoredToken() || "appwrite-session") : undefined,
      );
      if (identityMode === "guest" && response.guest_token) {
        window.localStorage.setItem(guestStorageKey(slug), response.guest_token);
      }
      setResult(response);
      setName(response.full_name || name);
      setStage("submitted");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ارسال پاسخ‌ها انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  function formatTime(seconds: number) {
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  if (stage === "loading") {
    return <section className="take-section"><div className="container take-card take-loading"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> در حال دریافت اطلاعات آزمون…</div></section>;
  }

  if (stage === "error") {
    return (
      <section className="take-section">
        <div className="container take-card take-empty">
          <span className="take-state-icon"><i className="fa-solid fa-circle-exclamation" aria-hidden="true" /></span>
          <h1>این آزمون در دسترس نیست.</h1>
          <p>{error}</p>
          <Link href="/" className="button button-primary">بازگشت به FastMoon</Link>
        </div>
      </section>
    );
  }

  if (stage === "submitted") {
    return (
      <section className="take-section">
        <div className="container take-card take-success">
          <div className="success-mark"><i className="fa-solid fa-check" aria-hidden="true" /></div>
          <div className="eyebrow eyebrow-muted">FASTMOON / RESPONSE RECEIVED</div>
          <h1>پاسخت ثبت شد.</h1>
          <p>ممنون، {result?.full_name || name}. نتیجه این آزمون برایت ذخیره شد.</p>
          {result && (
            <div className="result-summary">
              <span>نمره فعلی</span>
              <strong>{result.score} <small>/ {result.max_score}</small></strong>
              <small>{result.status === "pending_review" ? "بخشی از پاسخ‌ها پس از بررسی آزمون‌ساز نهایی می‌شود." : result.status === "reviewed" ? "نمره نهایی بررسی و ثبت شده است." : "نمره‌دهی خودکار انجام شد."}</small>
            </div>
          )}
          {result?.answers?.length ? (
            <div className="candidate-answer-review">
              <h2>پاسخ‌های ثبت‌شده</h2>
              {result.answers.map((answer) => (
                <div className="candidate-answer-row" key={answer.question_id}>
                  <strong>{answer.prompt}</strong>
                  <span>{answer.answer || "بدون پاسخ"}</span>
                </div>
              ))}
            </div>
          ) : null}
          {identityMode === "account" && currentUser ? (
            <div className="take-result-actions">
              <Link href="/profile/" className="button button-primary button-large"><i className="fa-solid fa-chart-line" aria-hidden="true" /> مشاهده همه سوابق</Link>
              <button type="button" className="button button-quiet button-large" onClick={() => {
                setAnswers({});
                setError("");
                setExpired(false);
                setRemaining(Math.max(0, (exam?.duration_minutes || 0) * 60));
                setResult(null);
                setStage("answers");
              }}><i className="fa-solid fa-rotate" aria-hidden="true" /> شرکت مجدد در آزمون</button>
            </div>
          ) : (
            <div className="take-result-actions">
              <p className="small-muted"><i className="fa-solid fa-lock" aria-hidden="true" /> نتیجه مهمان در همین مرورگر قابل بازیابی است.</p>
              <button type="button" className="button button-quiet button-large" onClick={() => {
                setAnswers({});
                setError("");
                setExpired(false);
                setRemaining(Math.max(0, (exam?.duration_minutes || 0) * 60));
                setResult(null);
                setStage("answers");
              }}><i className="fa-solid fa-rotate" aria-hidden="true" /> شرکت مجدد در آزمون</button>
            </div>
          )}
          <Link href="/" className="take-home-link">بازگشت به FastMoon</Link>
        </div>
      </section>
    );
  }

  if (!exam) return null;

  return (
    <section className="take-section">
      <div className="container take-container">
        <div className="take-brandline">
          <Link href="/" className="take-brand"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg`} alt="" /> FastMoon</Link>
          <span>محیط شرکت در آزمون</span>
        </div>
        <div className="take-card">
          <div className="take-card-head">
            <div>
              <div className="eyebrow eyebrow-muted">FASTMOON / ASSESSMENT</div>
              <h1>{exam.title}</h1>
              {exam.description && <p>{exam.description}</p>}
            </div>
            <div className="take-stats">
              <span><b>{exam.questions.length}</b> سؤال</span>
              <span><b>{exam.duration_minutes || "—"}</b> {exam.duration_minutes ? "دقیقه" : "زمان آزاد"}</span>
            </div>
          </div>

          {stage === "identity" && (
            <form className="take-form" onSubmit={start}>
              <div className="section-subheading"><span>مرحله ۰۱</span><h2>روش شرکت در آزمون</h2><p>می‌توانی با حساب FastMoon نتیجه را در سوابق نگه داری یا به‌صورت مهمان ادامه بدهی.</p></div>
              <div className="take-identity-options">
                {currentUser && (
                  <button type="button" className={identityMode === "account" ? "take-identity-card selected" : "take-identity-card"} onClick={() => setIdentityMode("account")}>
                    <i className="fa-solid fa-user-check" aria-hidden="true" />
                    <span><strong>ادامه با حساب FastMoon</strong><small>{currentUser.name || currentUser.email} · نتیجه در پنل کاربری ذخیره می‌شود</small></span>
                    {identityMode === "account" && <i className="fa-solid fa-circle-check selected-indicator" aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className={identityMode === "guest" ? "take-identity-card selected" : "take-identity-card"} onClick={() => setIdentityMode("guest")}>
                  <i className="fa-solid fa-user-clock" aria-hidden="true" />
                  <span><strong>ادامه به‌عنوان مهمان</strong><small>بدون ساخت حساب؛ نتیجه فقط در همین مرورگر قابل بازیابی است</small></span>
                  {identityMode === "guest" && <i className="fa-solid fa-circle-check selected-indicator" aria-hidden="true" />}
                </button>
              </div>
              {!currentUser && <p className="take-account-prompt"><Link href="/login/?mode=signup">ثبت‌نام یا ورود</Link> برای ذخیره خودکار سوابق در پنل کاربری.</p>}
              {identityMode === "guest" && (
                <label className="field"><span>نام و نام خانوادگی</span><input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} placeholder="نام کامل" autoComplete="name" /></label>
              )}
              {identityMode === "account" && currentUser && <div className="take-account-confirm"><i className="fa-solid fa-circle-user" aria-hidden="true" /> نتیجه با حساب <strong>{currentUser.email}</strong> ذخیره می‌شود.</div>}
              {exam.collect_phone && <label className="field"><span>شماره تلفن</span><input inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required placeholder="شماره تماس" autoComplete="tel" /></label>}
              {exam.collect_national_id && <label className="field"><span>کدملی</span><input inputMode="numeric" value={nationalId} onChange={(event) => setNationalId(event.target.value)} required pattern="[0-9]{10}" maxLength={10} placeholder="۱۰ رقم کدملی" /><small>کدملی خام ذخیره نمی‌شود؛ فقط شناسه هش‌شده برای کنترل تکرار ثبت خواهد شد.</small></label>}
              <div className="take-consent"><i className="fa-solid fa-circle-info" aria-hidden="true" /><p>اطلاعات خواسته‌شده فقط برای مدیریت همین آزمون استفاده می‌شود. در حالت مهمان، کلید بازیابی نتیجه در همین مرورگر نگهداری می‌شود.</p></div>
              {error && <div className="form-alert" role="alert">{error}</div>}
              <button className="button button-primary button-large button-full" type="submit">شروع آزمون <i className="fa-solid fa-arrow-left" aria-hidden="true" /></button>
            </form>
          )}

          {stage === "answers" && (
            <form className="take-form" onSubmit={submit}>
              <div className="exam-progress-head">
                <div><span className="overline">مرحله ۰۲ / پاسخ‌گویی</span><strong>{exam.questions.length} سؤال · {totalPoints} نمره</strong></div>
                {exam.duration_minutes > 0 && <div className={`timer-pill ${expired ? "timer-expired" : ""}`}><i className="fa-regular fa-clock" aria-hidden="true" /> {formatTime(remaining)}{expired ? " · زمان تمام شد" : ""}</div>}
              </div>
              <div className="exam-progress">
                <span style={{ width: `${Math.min(100, (Object.keys(answers).filter((key) => answers[key]?.trim()).length / exam.questions.length) * 100)}%` }} />
              </div>
              {exam.questions.map((question, index) => (
                <article className="take-question" key={question.id}>
                  <div className="take-question-meta"><span>سؤال {String(index + 1).padStart(2, "0")}</span><span>{question.points} نمره {question.required ? "· اجباری" : "· اختیاری"}</span></div>
                  <h3>{question.prompt}</h3>
                  {question.type === "mcq" ? (
                    <div className="take-options">
                      {question.options.map((option, optionIndex) => (
                        <label className={`take-option ${answers[question.id] === option ? "chosen" : ""}`} key={optionIndex}>
                          <input type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />
                          <span className="option-letter">{["الف", "ب", "ج", "د", "هـ", "و"][optionIndex] || optionIndex + 1}</span>
                          <span>{option}</span>
                          <i>{answers[question.id] === option ? <i className="fa-solid fa-check" aria-hidden="true" /> : null}</i>
                        </label>
                      ))}
                    </div>
                  ) : question.type === "short" ? (
                    <input className="answer-input" value={answers[question.id] || ""} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder="پاسخ کوتاه را بنویس…" />
                  ) : (
                    <textarea className="answer-input answer-textarea" rows={5} value={answers[question.id] || ""} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder="پاسخ تشریحی خود را بنویس…" />
                  )}
                </article>
              ))}
              {error && <div className="form-alert" role="alert">{error}</div>}
              <div className="take-submit-row"><span>پیش از ارسال، پاسخ‌ها را مرور کن.</span><button type="submit" disabled={busy} className="button button-primary button-large">{busy ? "در حال ارسال…" : "ثبت نهایی پاسخ‌ها"} <i className="fa-solid fa-check" aria-hidden="true" /></button></div>
            </form>
          )}
        </div>
        <div className="take-footer-note">ارائه‌شده با <strong>FastMoon</strong> · پاسخ‌ها پس از ثبت برای برگزارکننده ارسال می‌شوند.</div>
      </div>
    </section>
  );
}
