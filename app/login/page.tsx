"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { account } from "@/lib/appwrite";
import { getSessionUser, logoutSession, notifyAuthChanged } from "@/lib/auth";
import type { FastMoonUser } from "@/lib/roles";
import { apiRequest } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [activeUser, setActiveUser] = useState<FastMoonUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getSessionUser(),
      apiRequest<{ first_admin_available: boolean }>("/auth/status").catch(() => ({ first_admin_available: false })),
    ]).then(([current, status]) => {
      if (!active) return;
      setActiveUser(current);
      setSetupAvailable(Boolean(status.first_admin_available));
      const requestedSetup = new URLSearchParams(window.location.search).get("mode") === "setup";
      setMode(status.first_admin_available || requestedSetup ? "setup" : "login");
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

      if (mode === "setup") {
        if (!setupAvailable) throw new Error("ساخت حساب مدیر اولیه دیگر فعال نیست.");
        await apiRequest("/auth/bootstrap", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
        });
      }

      try {
        await account.createEmailPasswordSession({ email: email.trim(), password });
      } catch (reason) {
        // Appwrite rejects a second session. Recover the already active one instead of
        // asking the user to repeat the same login request.
        const existing = await getSessionUser();
        if (existing) {
          setActiveUser(existing);
          notifyAuthChanged();
          return;
        }
        throw reason;
      }

      const signedIn = await getSessionUser();
      if (!signedIn) throw new Error("ورود انجام شد اما نشست حساب قابل بازیابی نیست. دوباره تلاش کن.");
      notifyAuthChanged();
      router.push("/dashboard/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "عملیات انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-section">
      <div className="container auth-layout">
        <div className="auth-aside">
          <div className="auth-mark"><img src={\`\${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg\`} alt="FastMoon" /></div>
          <div className="eyebrow eyebrow-light">FASTMOON / CONTROL ROOM</div>
          <h1>مدیریت آزمون‌ها<br /><span>از یک نقطه.</span></h1>
          <p>پنل اختصاصی برای ساخت آزمون، انتشار لینک و بررسی پاسخ شرکت‌کنندگان.</p>
          <div className="auth-points"><span>✓ فضای مدیریت شخصی</span><span>✓ لینک اختصاصی برای هر آزمون</span><span>✓ گزارش پاسخ‌ها و نمره‌ها</span></div>
        </div>
        <div className="auth-card">
          {checkingSession ? (
            <div className="loading-panel">در حال بررسی نشست حساب…</div>
          ) : activeUser ? (
            <div className="auth-card-heading active-session-card">
              <span className="overline"><i className="fa-solid fa-shield-check" aria-hidden="true" /> ACTIVE SESSION</span>
              <h2>از قبل وارد شده‌ای.</h2>
              <p>نشست فعال برای <strong>{activeUser.name || activeUser.email}</strong> پیدا شد. برای جلوگیری از خطای ساخت نشست جدید، دوباره ورود نمی‌زنیم.</p>
              <Link href="/dashboard/" className="button button-primary button-full button-large">
                ادامه به پنل <i className="fa-solid fa-arrow-left" aria-hidden="true" />
              </Link>
              <button type="button" className="button button-quiet button-full" onClick={switchAccount} disabled={busy}>
                {busy ? "در حال خروج…" : "خروج و ورود با حساب دیگر"}
              </button>
            </div>
          ) : (
            <>
              <div className="auth-card-heading">
                <span className="overline">ورود امن مدیر</span>
                <h2>{mode === "login" ? "خوش برگشتی." : "ساخت حساب مدیر"}</h2>
                <p>{mode === "login" ? "برای دسترسی به آزمون‌ها وارد حساب خودت شو." : "حساب نخستین مدیر را بساز؛ ثبت‌نام اولیه فقط یک‌بار امکان‌پذیر است."}</p>
              </div>
              <form onSubmit={submit} className="form-stack">
                {mode === "setup" && <label className="field"><span>نام مدیر</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="نام و نام خانوادگی" required minLength={2} maxLength={100} /></label>}
                <label className="field"><span>ایمیل</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" required /></label>
                <label className="field"><span>گذرواژه</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="حداقل ۱۲ نویسه" required minLength={12} /></label>
                {error && <div className="form-alert" role="alert">{error}</div>}
                <button type="submit" className="button button-primary button-full button-large" disabled={busy || (mode === "setup" && !setupAvailable)}>
                  {busy ? "در حال بررسی…" : mode === "login" ? "ورود به پنل" : "ساخت حساب مدیر"} <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                </button>
              </form>
              <div className="auth-switch">
                {setupAvailable
                  ? (mode === "login"
                    ? <>اولین بار است؟ <button type="button" onClick={() => { setMode("setup"); setError(""); }}>ساخت حساب اولیه</button></>
                    : <>حساب مدیر را قبلاً ساخته‌ای؟ <button type="button" onClick={() => { setMode("login"); setError(""); }}>ورود</button></>)
                  : <span>ورود فقط برای مدیر ثبت‌شده فعال است.</span>}
              </div>
              <div className="auth-footnote">با ورود، تأیید می‌کنی که از داده‌های شرکت‌کنندگان فقط برای اجرای آزمون استفاده می‌کنی.</div>
            </>
          )}
          <Link href="/support/" className="back-home"><i className="fa-solid fa-headset" aria-hidden="true" /> مرکز پشتیبانی</Link>
          <Link href="/" className="back-home">← بازگشت به صفحه اصلی</Link>
        </div>
      </div>
    </section>
  );
}
