"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { account } from "@/lib/appwrite";
import { apiRequest, getStoredToken } from "@/lib/api";
import { getSessionUser, logoutSession, notifyAuthChanged } from "@/lib/auth";
import { getFastMoonRole, getRoleDescription, getRoleLabel, getFastMoonAccountType, getAccountTypeLabel, type FastMoonRole, type FastMoonUser } from "@/lib/roles";
import { GravatarAvatar } from "@/components/gravatar-avatar";

type ExamHistoryItem = { id: string; exam_id: string; exam_title: string; slug: string; score: number; max_score: number; status: string; submitted_at: string };

function extractExamHistory(value: unknown, depth = 0, seen = new Set<object>()): ExamHistoryItem[] | null {
  if (depth > 7 || value == null) return null;
  if (typeof value === "string") {
    try { return extractExamHistory(JSON.parse(value) as unknown, depth + 1, seen); }
    catch { return null; }
  }
  if (typeof value !== "object") return null;
  if (seen.has(value)) return null;
  seen.add(value);

  const isHistoryRow = (item: unknown): item is ExamHistoryItem => {
    if (!item || typeof item !== "object") return false;
    const row = item as Record<string, unknown>;
    return typeof (row.id ?? row.$id) === "string" && (typeof row.exam_id === "string" || typeof row.exam_title === "string");
  };

  if (Array.isArray(value)) {
    if (value.length === 0) return [];
    if (value.some(isHistoryRow)) return value.filter(isHistoryRow).map((row) => ({
      ...row,
      id: String(row.id ?? (row as unknown as Record<string, unknown>).$id ?? ""),
      exam_id: String(row.exam_id ?? ""),
      exam_title: String(row.exam_title ?? "آزمون"),
      slug: String(row.slug ?? ""),
      score: Number(row.score ?? 0),
      max_score: Number(row.max_score ?? 0),
      status: String(row.status ?? ""),
      submitted_at: String(row.submitted_at ?? ""),
    }));
    for (const item of value) {
      const found = extractExamHistory(item, depth + 1, seen);
      if (found) return found;
    }
    return null;
  }

  const record = value as Record<string, unknown>;
  for (const key of ["results", "submissions", "rows", "items", "documents"]) {
    const candidate = record[key];
    if (Array.isArray(candidate)) {
      if (candidate.length === 0) return [];
      if (candidate.some(isHistoryRow)) return extractExamHistory(candidate, depth + 1, seen);
    }
    if (candidate && typeof candidate === "object") {
      const found = extractExamHistory(candidate, depth + 1, seen);
      if (found) return found;
    }
  }
  for (const key of ["data", "result", "payload", "body", "response", "responseBody"]) {
    const found = extractExamHistory(record[key], depth + 1, seen);
    if (found) return found;
  }
  for (const nested of Object.values(record)) {
    const found = extractExamHistory(nested, depth + 1, seen);
    if (found) return found;
  }
  return null;
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<FastMoonUser | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [role, setRole] = useState<FastMoonRole>("member");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<Array<{id:string;exam_id:string;exam_title:string;slug:string;score:number;max_score:number;status:string;submitted_at:string}>>([]);
  const [historyError, setHistoryError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSessionUser().then(async (current) => {
      if (!active) return;
      if (!current) {
        router.replace("/login/");
        return;
      }
      setUser(current);
      setName(current.name || "");
      setBio(typeof current.prefs?.bio === "string" ? current.prefs.bio : "");
      setRole(getFastMoonRole(current));
      try {
        const history = await apiRequest<unknown>("/me/results", {}, getStoredToken() || "appwrite-session");
        const rows = extractExamHistory(history);
        if (active) {
          setResults(rows ?? []);
          setHistoryError(rows === null ? "پاسخ API دریافت شد، اما هیچ آرایهٔ سوابق قابل‌شناسایی در آن نبود." : "");
        }
      } catch (reason) {
        if (active) {
          setResults([]);
          setHistoryError(reason instanceof Error ? reason.message : "دریافت سوابق از سرور ناموفق بود.");
        }
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [router]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setError("نام باید بین ۲ تا ۱۰۰ نویسه باشد.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    try {
      await account.updateName({ name: cleanName });
      await account.updatePrefs({ ...(user.prefs || {}), bio: bio.trim().slice(0, 280) });
      const updated = await getSessionUser();
      if (updated) {
        setUser(updated);
        setName(updated.name || cleanName);
        setRole(getFastMoonRole(updated));
      }
      notifyAuthChanged();
      setMessage("تغییرات پروفایل ذخیره شد.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ذخیره پروفایل انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await logoutSession();
    router.replace("/login/");
  }

  if (loading) {
    return <section className="profile-section"><div className="container loading-panel">در حال دریافت پروفایل…</div></section>;
  }
  if (!user) return null;

  return (
    <section className="profile-section">
      <div className="container profile-container">
        <div className="profile-heading">
          <div>
            <div className="eyebrow eyebrow-muted">FASTMOON / ACCOUNT</div>
            <h1>پروفایل <span>من</span></h1>
            <p>اطلاعات نمایشی حساب و نقش دسترسی خودت را مدیریت کن.</p>
          </div>
          <Link className="button button-quiet" href={getFastMoonAccountType(user) === "exam_maker" ? "/dashboard/" : "/"}><i className="fa-solid fa-arrow-left" aria-hidden="true" /> {getFastMoonAccountType(user) === "exam_maker" ? "پنل آزمون‌ساز" : "بازگشت به خانه"}</Link>
        </div>

        <div className="profile-grid">
          <aside className="panel profile-summary">
            <GravatarAvatar className="profile-avatar" email={user.email} name={user.name} size={180} />
            <h2>{user.name || "کاربر FastMoon"}</h2>
            <p>{user.email}</p>
            <a className="gravatar-hint" href="https://gravatar.com" target="_blank" rel="noopener noreferrer">تصویر این حساب از Gravatar و بر اساس ایمیل بالا نمایش داده می‌شود.</a>
            <span className={"role-badge role-" + role}>
              <i className="fa-solid fa-shield-halved" aria-hidden="true" /> {role === "admin" || role === "support" ? getRoleLabel(role) : getAccountTypeLabel(getFastMoonAccountType(user))}
            </span>
            <p className="role-description">{role === "admin" || role === "support" ? getRoleDescription(role) : getFastMoonAccountType(user) === "exam_maker" ? "حساب آزمون‌ساز؛ می‌توانی آزمون‌های خودت را بسازی و مدیریت کنی." : "حساب شرکت‌کننده؛ می‌توانی آزمون بدهی و سوابق نمره‌هایت را اینجا ببینی."}</p>
            <div className="profile-summary-links">
              <Link href="/support/"><i className="fa-solid fa-headset" aria-hidden="true" /> مرکز پشتیبانی</Link>
              <button type="button" onClick={signOut}><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /> خروج از حساب</button>
            </div>
          </aside>

          <section className="panel profile-edit-panel">
            <div className="panel-heading">
              <div><span className="overline">PERSONAL INFORMATION</span><h2>اطلاعات حساب</h2></div>
              <span className="panel-symbol"><i className="fa-solid fa-user-pen" aria-hidden="true" /></span>
            </div>
            <form className="form-stack" onSubmit={saveProfile}>
              <label className="field">
                <span>نام نمایشی</span>
                <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required />
              </label>
              <label className="field">
                <span>ایمیل حساب</span>
                <input type="email" value={user.email} readOnly aria-readonly="true" />
                <small>ایمیل شناسه ورود حساب است و از این صفحه تغییر نمی‌کند.</small>
              </label>
              <label className="field">
                <span>درباره من <small>اختیاری · حداکثر ۲۸۰ نویسه</small></span>
                <textarea rows={4} value={bio} onChange={(event) => setBio(event.target.value)} maxLength={280} placeholder="یک توضیح کوتاه درباره خودت…" />
              </label>
              {error && <div className="form-alert" role="alert">{error}</div>}
              {message && <div className="form-success" role="status">{message}</div>}
              <button className="button button-primary button-large" type="submit" disabled={saving}>
                {saving ? "در حال ذخیره…" : "ذخیره تغییرات"} <i className="fa-solid fa-floppy-disk" aria-hidden="true" />
              </button>
            </form>
            <div className="role-security-note">
              <i className="fa-solid fa-lock" aria-hidden="true" />
              <span>نوع حساب در Appwrite ذخیره می‌شود؛ تغییر نوع حساب از این صفحه انجام نمی‌شود.</span>
            </div>
          </section>
          <section className="panel profile-results-panel">
            <div className="panel-heading">
              <div><span className="overline">MY EXAM HISTORY</span><h2>سوابق آزمون‌های من</h2></div>
              <span className="count-bubble">{results.length}</span>
            </div>
            {historyError && <div className="form-alert" role="alert">{historyError}</div>}
            {results.length === 0 ? (
              <div className="profile-results-empty">
                <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
                <p>هنوز نتیجه‌ای با این حساب ثبت نشده است.</p>
              </div>
            ) : (
              <div className="profile-results-list">
                {results.map((item) => (
                  <article className="profile-result-row" key={item.id}>
                    <div className="profile-result-info">
                      <strong>{item.exam_title}</strong>
                      <small>{new Date(item.submitted_at).toLocaleString("fa-IR")}</small>
                      <span className={"result-status result-" + item.status}>{item.status === "pending_review" ? "در انتظار بررسی" : item.status === "reviewed" ? "نهایی‌شده" : "ارزیابی خودکار"}</span>
                    </div>
                    <div className="profile-result-score"><strong>{item.score}</strong><small>از {item.max_score}</small></div>
                    {item.slug && <Link href={"/exam/?code=" + encodeURIComponent(item.slug)} aria-label={"باز کردن نتیجه " + item.exam_title}><i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></Link>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
