"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ID } from "appwrite";
import { account } from "@/lib/appwrite";
import { getSessionUser, logoutSession, notifyAuthChanged } from "@/lib/auth";
import type { FastMoonUser, FastMoonAccountType } from "@/lib/roles";
import { getAccountHomePath, getAccountTypeLabel, getFastMoonAccountType } from "@/lib/roles";
import { saveToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [activeUser, setActiveUser] = useState<FastMoonUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState<FastMoonAccountType>("exam_maker");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const requestedMode = new URLSearchParams(window.location.search).get("mode");
    if (requestedMode === "setup" || requestedMode === "signup") setMode("signup");
    let active = true;
    getSessionUser().then((current) => {
      if (!active) return;
      setActiveUser(current);
    }).finally(() => {
      if (active) setCheckingSession(false);
    });
    return () => { active = false; };
  }, []);

  async function switchAccount() {
    setBusy(true);
    await logoutSession();
    setActiveUser(null);
    setError("");
    setBusy(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const current = await getSessionUser();
      if (current) {
        setActiveUser(current);
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      if (mode === "signup") {
        const cleanName = name.trim();
        if (cleanName.length < 2 || cleanName.length > 100) {
          throw new Error("نام باید بین ۲ تا ۱۰۰ نویسه باشد.");
        }
        await account.create({
          userId: ID.unique(),
          email: cleanEmail,
          password,
          name: cleanName,
        });
        await account.createEmailPasswordSession({ email: cleanEmail, password });
        await account.updatePrefs({ account_type: accountType });
      } else {
        await account.createEmailPasswordSession({ email: cleanEmail, password });
      }

      const signedIn = await getSessionUser();
      if (!signedIn) throw new Error("ورود انجام شد اما نشست حساب قابل بازیابی نیست. دوباره تلاش کن.");
      saveToken();
      notifyAuthChanged();
      router.replace(getAccountHomePath(signedIn));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "عملیات انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  const activeType = getFastMoonAccountType(activeUser);

  return (
    <section className="auth-section">
      <div className="container auth-layout">
        <div className="auth-aside">
          <div className="auth-mark"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg`} alt="FastMoon" /></div>
          <div className="eyebrow eyebrow-light">FASTMOON / YOUR SPACE</div>
          <h1>آزمون بده.<br /><span>یا آزمون بساز.</span></h1>
          <p>با یک حساب FastMoon می‌توانی نتیجه آزمون‌هایت را نگه داری؛ یا فضای شخصی خودت را برای طراحی و انتشار آزمون بسازی.</p>
          <div className="auth-points">
            <span><i className="fa-solid fa-check-circle" aria-hidden="true" /> ساخت آزادانه آزمون</span>
            <span><i className="fa-solid fa-check-circle" aria-hidden="true" /> مشاهده نتیجه و سوابق</span>
            <span><i className="fa-solid fa-check-circle" aria-hidden="true" /> شرکت مهمان بدون ثبت‌نام</span>
          </div>
        </div>
        <div className="auth-card">
          {checkingSession ? (
            <div className="loading-panel">در حال بررسی نشست حساب…</div>
          ) : activeUser ? (
            <div className="auth-card-heading active-session-card">
              <span className="overline"><i className="fa-solid fa-circle-check" aria-hidden="true" /> ACTIVE SESSION</span>
              <h2>از قبل وارد شده‌ای.</h2>
              <p>حساب <strong>{activeUser.name || activeUser.email}</strong> با نوع «{getAccountTypeLabel(activeType)}» فعال است.</p>
              <Link href={getAccountHomePath(activeUser)} className="button button-primary button-full button-large">
                ادامه به فضای من <i className="fa-solid fa-arrow-left" aria-hidden="true" />
              </Link>
              <button type="button" className="button button-quiet button-full" onClick={switchAccount} disabled={busy}>
                {busy ? "در حال خروج…" : "خروج و ورود با حساب دیگر"}
              </button>
            </div>
          ) : (
            <>
              <div className="auth-card-heading">
                <span className="overline">{mode === "login" ? "WELCOME BACK" : "JOIN FASTMOON"}</span>
                <h2>{mode === "login" ? "خوش برگشتی." : "حساب جدید بساز."}</h2>
                <p>{mode === "login" ? "برای ادامه، وارد حساب FastMoon شو." : "همه می‌توانند رایگان ثبت‌نام کنند؛ نوع حساب را خودت انتخاب کن."}</p>
              </div>

              <div className="auth-mode-switch" role="tablist" aria-label="نوع عملیات حساب">
                <button type="button" className={mode === "login" ? "is-active" : ""} onClick={() => { setMode("login"); setError(""); }}>ورود</button>
                <button type="button" className={mode === "signup" ? "is-active" : ""} onClick={() => { setMode("signup"); setError(""); }}>ثبت‌نام</button>
              </div>

              <form onSubmit={submit} className="form-stack">
                {mode === "signup" && (
                  <>
                    <label className="field">
                      <span>نام و نام خانوادگی</span>
                      <input value={name} onChange={(event) => setName(event.target.value)} placeholder="نام کامل" required minLength={2} maxLength={100} autoComplete="name" />
                    </label>
                    <div className="field">
                      <span>نوع حساب را انتخاب کن</span>
                      <div className="account-type-options">
                        <label className={accountType === "exam_maker" ? "account-type-card selected" : "account-type-card"}>
                          <input type="radio" name="accountType" value="exam_maker" checked={accountType === "exam_maker"} onChange={() => setAccountType("exam_maker")} />
                          <span className="account-type-icon"><i className="fa-solid fa-file-pen" aria-hidden="true" /></span>
                          <span><strong>آزمون‌ساز</strong><small>ساخت، انتشار و مدیریت آزمون‌ها</small></span>
                        </label>
                        <label className={accountType === "candidate" ? "account-type-card selected" : "account-type-card"}>
                          <input type="radio" name="accountType" value="candidate" checked={accountType === "candidate"} onChange={() => setAccountType("candidate")} />
                          <span className="account-type-icon"><i className="fa-solid fa-user-graduate" aria-hidden="true" /></span>
                          <span><strong>شرکت‌کننده</strong><small>شرکت در آزمون و نگهداری سوابق نمره</small></span>
                        </label>
                      </div>
                    </div>
                  </>
                )}
                <label className="field">
                  <span>ایمیل</span>
                  <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" required />
                </label>
                <label className="field">
                  <span>گذرواژه</span>
                  <input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۸ نویسه" required minLength={8} />
                </label>
                {error && <div className="form-alert" role="alert">{error}</div>}
                <button type="submit" className="button button-primary button-full button-large" disabled={busy}>
                  {busy ? "در حال انجام…" : mode === "login" ? "ورود به FastMoon" : "ساخت حساب رایگان"}
                  <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                </button>
              </form>
              <div className="auth-footnote">برای شرکت در آزمون‌ها نیازی به حساب نیست؛ می‌توانی به‌صورت مهمان هم شرکت کنی.</div>
            </>
          )}
          <Link href="/support/" className="back-home"><i className="fa-solid fa-headset" aria-hidden="true" /> مرکز پشتیبانی</Link>
          <Link href="/" className="back-home"><i className="fa-solid fa-house" aria-hidden="true" /> بازگشت به صفحه اصلی</Link>
        </div>
      </div>
    </section>
  );
}
