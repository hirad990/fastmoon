"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { account } from "@/lib/appwrite";
import { apiRequest, saveToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<{ first_admin_available: boolean }>("/auth/status")
      .then((result) => {
        if (!active) return;
        setSetupAvailable(result.first_admin_available);
        const requestedSetup = new URLSearchParams(window.location.search).get("mode") === "setup";
        setMode(result.first_admin_available && requestedSetup ? "setup" : result.first_admin_available ? "setup" : "login");
      })
      .catch(() => {
        if (!active) return;
        setSetupAvailable(false);
        setMode("login");
      });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "setup") {
        if (!setupAvailable) throw new Error("ساخت حساب مدیر اولیه دیگر فعال نیست.");
        await apiRequest("/auth/bootstrap", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
        });
      }
      await account.createEmailPasswordSession({ email: email.trim(), password });
      saveToken();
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
        <div className="auth-aside"><div className="auth-mark"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg`} alt="FastMoon" /></div><div className="eyebrow eyebrow-light">FASTMOON / CONTROL ROOM</div><h1>مدیریت آزمون‌ها<br /><span>از یک نقطه.</span></h1><p>پنل اختصاصی برای ساخت آزمون، انتشار لینک و بررسی پاسخ شرکت‌کنندگان.</p><div className="auth-points"><span>✓ فضای مدیریت شخصی</span><span>✓ لینک اختصاصی برای هر آزمون</span><span>✓ گزارش پاسخ‌ها و نمره‌ها</span></div></div>
        <div className="auth-card">
          <div className="auth-card-heading"><span className="overline">ورود امن مدیر</span><h2>{mode === "login" ? "خوش برگشتی." : "ساخت حساب مدیر"}</h2><p>{mode === "login" ? "برای دسترسی به آزمون‌ها وارد حساب خودت شو." : "حساب نخستین مدیر را بساز؛ ثبت‌نام اولیه فقط یک‌بار امکان‌پذیر است."}</p></div>
          <form onSubmit={submit} className="form-stack">
            {mode === "setup" && <label className="field"><span>نام مدیر</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام و نام خانوادگی" required minLength={2} maxLength={100} /></label>}
            <label className="field"><span>ایمیل</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required /></label>
            <label className="field"><span>گذرواژه</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="حداقل ۱۲ نویسه" required minLength={12} /></label>
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button type="submit" className="button button-primary button-full button-large" disabled={busy || (mode === "setup" && !setupAvailable)}>{busy ? "در حال بررسی…" : mode === "login" ? "ورود به پنل" : "ساخت حساب مدیر"}<span>←</span></button>
          </form>
          <div className="auth-switch">{setupAvailable ? (mode === "login" ? <>اولین بار است؟ <button onClick={() => { setMode("setup"); setError(""); }}>ساخت حساب اولیه</button></> : <>حساب مدیر را قبلاً ساخته‌ای؟ <button onClick={() => { setMode("login"); setError(""); }}>ورود</button></>) : <span>ورود فقط برای مدیر ثبت‌شده فعال است.</span>}</div>
          <div className="auth-footnote">با ورود، تأیید می‌کنی که از داده‌های شرکت‌کنندگان فقط برای اجرای آزمون استفاده می‌کنی.</div>
          <Link href="/" className="back-home">← بازگشت به صفحه اصلی</Link>
        </div>
      </div>
    </section>
  );
}
