"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { account } from "@/lib/appwrite";
import { getSessionUser, logoutSession, notifyAuthChanged } from "@/lib/auth";
import { getFastMoonRole, getRoleDescription, getRoleLabel, type FastMoonRole, type FastMoonUser } from "@/lib/roles";
import { GravatarAvatar } from "@/components/gravatar-avatar";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<FastMoonUser | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [role, setRole] = useState<FastMoonRole>("member");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSessionUser().then((current) => {
      if (!active) return;
      if (!current) {
        router.replace("/login/");
        return;
      }
      setUser(current);
      setName(current.name || "");
      setBio(typeof current.prefs?.bio === "string" ? current.prefs.bio : "");
      setRole(getFastMoonRole(current));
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
          <Link className="button button-quiet" href="/dashboard/"><i className="fa-solid fa-gauge-high" aria-hidden="true" /> بازگشت به پنل</Link>
        </div>

        <div className="profile-grid">
          <aside className="panel profile-summary">
            <GravatarAvatar className="profile-avatar" email={user.email} name={user.name} size={180} />
            <h2>{user.name || "کاربر FastMoon"}</h2>
            <p>{user.email}</p>
            <a className="gravatar-hint" href="https://gravatar.com" target="_blank" rel="noopener noreferrer">تصویر این حساب از Gravatar و بر اساس ایمیل بالا نمایش داده می‌شود.</a>
            <span className={"role-badge role-" + role}>
              <i className="fa-solid fa-shield-halved" aria-hidden="true" /> {getRoleLabel(role)}
            </span>
            <p className="role-description">{getRoleDescription(role)}</p>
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
              <span>نقش حساب از Appwrite Labels خوانده می‌شود و توسط خود کاربر قابل تغییر نیست.</span>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
