"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, saveToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "setup") setMode("setup");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = mode === "setup"
        ? await apiRequest<{ token: string }>("/auth/bootstrap", { method: "POST", body: JSON.stringify({ name, email, password, setup_key: setupKey }) })
        : await apiRequest<{ token: string }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      saveToken(result.token);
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
          <div className="auth-card-heading"><span className="overline">ورود امن مدیر</span><h2>{mode === "login" ? "خوش برگشتی." : "راه‌اندازی مدیر اصلی"}</h2><p>{mode === "login" ? "برای دسترسی به آزمون‌ها وارد حساب خودت شو." : "این مرحله فقط یک بار، برای ساخت نخستین حساب مدیر استفاده می‌شود."}</p></div>
          <form onSubmit={submit} className="form-stack">
            {mode === "setup" && <label className="field"><span>نام مدیر</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام و نام خانوادگی" required minLength={2} maxLength={100} /></label>}
            <label className="field"><span>ایمیل</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required /></label>
            <label className="field"><span>گذرواژه</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="حداقل ۱۲ نویسه" required minLength={12} /></label>
            {mode === "setup" && <label className="field"><span>کلید راه‌اندازی</span><input type="password" value={setupKey} onChange={(e) => setSetupKey(e.target.value)} placeholder="کلیدی که در تنظیمات PHP قرار داده‌ای" required /></label>}
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button type="submit" className="button button-primary button-full button-large" disabled={busy}>{busy ? "در حال بررسی…" : mode === "login" ? "ورود به پنل" : "ساخت حساب مدیر"}<span>←</span></button>
          </form>
          <div className="auth-switch">{mode === "login" ? <>هنوز مدیر اصلی ساخته نشده؟ <button onClick={() => { setMode("setup"); setError(""); }}>راه‌اندازی اولیه</button></> : <>حساب مدیر را قبلاً ساخته‌ای؟ <button onClick={() => { setMode("login"); setError(""); }}>ورود</button></>}</div>
          <div className="auth-footnote">با ورود، تأیید می‌کنی که از داده‌های شرکت‌کنندگان فقط برای اجرای آزمون استفاده می‌کنی.</div>
          <Link href="/" className="back-home">← بازگشت به صفحه اصلی</Link>
        </div>
      </div>
    </section>
  );
}
