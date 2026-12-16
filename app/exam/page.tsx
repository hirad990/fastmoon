"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { normalizePublicExam } from "@/lib/normalizers";
import type { PublicExam } from "@/lib/types";

type Stage = "loading" | "identity" | "answers" | "submitted" | "error";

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
  const [result, setResult] = useState<{ score: number; max_score: number; status: string } | null>(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code") || "";
    if (!code) {
      setError("کد آزمون در لینک وجود ندارد.");
      setStage("error");
      return;
    }
    setSlug(code);
    apiRequest<unknown>(\`/public/\${encodeURIComponent(code)}\`)
      .then((data) => {
        const normalized = normalizePublicExam(data);
        if (!normalized.title || normalized.questions.length === 0) {
          throw new Error("ساختار اطلاعات آزمون معتبر نیست یا هنوز سؤالی برای آن ثبت نشده است.");
        }
        setExam(normalized);
        setStage("identity");
        setRemaining(Math.max(0, normalized.duration_minutes * 60));
      })
      .catch((reason) => {
        setError(reason instanceof Error ? reason.message : "آزمون پیدا نشد یا منتشر نشده است.");
        setStage("error");
      });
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
    setStage("answers");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exam || busy) return;
    setError("");
    setBusy(true);
    try {
      const response = await apiRequest<{ score: number; max_score: number; status: string }>(
        \`/public/\${encodeURIComponent(slug)}/submissions\`,
        {
          method: "POST",
          body: JSON.stringify({
            full_name: name.trim(),
            phone: exam.collect_phone ? phone.trim() : undefined,
            national_id: exam.collect_national_id ? nationalId.trim() : undefined,
            answers,
          }),
        },
      );
      setResult(response);
      setStage("submitted");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ارسال پاسخ‌ها انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  function formatTime(seconds: number) {
    return \`\${String(Math.floor(seconds / 60)).padStart(2, "0")}:\${String(seconds % 60).padStart(2, "0")}\`;
  }

  if (stage === "loading") {
    return <section className="take-section"><div className="container take-card take-loading">در حال دریافت اطلاعات آزمون…</div></section>;
  }

  if (stage === "error") {
    return (
      <section className="take-section">
        <div className="container take-card take-empty">
          <span className="empty-moon">◔</span>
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
          <div className="success-mark">✓</div>
          <div className="eyebrow eyebrow-muted">FASTMOON / RESPONSE RECEIVED</div>
          <h1>پاسخت ثبت شد.</h1>
          <p>ممنون، {name}. پاسخ‌های آزمون با موفقیت ارسال شدند.</p>
          {result && <div className="result-summary"><span>نمره فعلی</span><strong>{result.score} <small>/ {result.max_score}</small></strong><small>{result.status === "pending_review" ? "بخشی از پاسخ‌ها نیازمند بررسی مدرس است." : "نمره‌دهی خودکار انجام شد."}</small></div>}
          <p className="small-muted">این صفحه را می‌توانی ببندی.</p>
        </div>
      </section>
    );
  }

  if (!exam) return null;

  return (
    <section className="take-section">
      <div className="container take-container">
        <div className="take-brandline">
          <Link href="/" className="take-brand"><img src={\`\${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg\`} alt="" /> FastMoon</Link>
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
              <div className="section-subheading"><span>مرحله ۰۱</span><h2>مشخصات شرکت‌کننده</h2><p>اطلاعات خواسته‌شده را وارد کن تا آزمون آغاز شود.</p></div>
              <label className="field"><span>نام و نام خانوادگی</span><input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} placeholder="نام کامل" /></label>
              {exam.collect_phone && <label className="field"><span>شماره تلفن</span><input inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required placeholder="شماره تماس" /></label>}
              {exam.collect_national_id && <label className="field"><span>کدملی</span><input inputMode="numeric" value={nationalId} onChange={(event) => setNationalId(event.target.value)} required pattern="[0-9]{10}" maxLength={10} placeholder="۱۰ رقم کدملی" /><small>کدملی خام ذخیره نمی‌شود؛ فقط شناسه هش‌شده برای کنترل تکرار ثبت خواهد شد.</small></label>}
              <div className="take-consent"><span>i</span><p>اطلاعات این فرم فقط برای مدیریت همین آزمون استفاده می‌شود. در صورت ابهام درباره ضرورت ارائه اطلاعات، پیش از ادامه با برگزارکننده هماهنگ کن.</p></div>
              <button className="button button-primary button-large button-full" type="submit">شروع آزمون <i className="fa-solid fa-arrow-left" aria-hidden="true" /></button>
            </form>
          )}

          {stage === "answers" && (
            <form className="take-form" onSubmit={submit}>
              <div className="exam-progress-head">
                <div><span className="overline">مرحله ۰۲ / پاسخ‌گویی</span><strong>{exam.questions.length} سؤال · {totalPoints} نمره</strong></div>
                {exam.duration_minutes > 0 && <div className={\`timer-pill \${expired ? "timer-expired" : ""}\`}><span>◷</span>{formatTime(remaining)}{expired ? " · زمان تمام شد" : ""}</div>}
              </div>
              <div className="exam-progress">
                <span style={{ width: \`\${Math.min(100, (Object.keys(answers).filter((key) => answers[key]?.trim()).length / exam.questions.length) * 100)}%\` }} />
              </div>
              {exam.questions.map((question, index) => (
                <article className="take-question" key={question.id}>
                  <div className="take-question-meta"><span>سؤال {String(index + 1).padStart(2, "0")}</span><span>{question.points} نمره {question.required ? "· اجباری" : "· اختیاری"}</span></div>
                  <h3>{question.prompt}</h3>
                  {question.type === "mcq" ? (
                    <div className="take-options">
                      {question.options.map((option, optionIndex) => (
                        <label className={\`take-option \${answers[question.id] === option ? "chosen" : ""}\`} key={optionIndex}>
                          <input type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />
                          <span className="option-letter">{["الف", "ب", "ج", "د", "هـ", "و"][optionIndex] || optionIndex + 1}</span>
                          <span>{option}</span>
                          <i>{answers[question.id] === option ? "✓" : ""}</i>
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
