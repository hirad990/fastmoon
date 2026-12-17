"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { account } from "@/lib/appwrite";
import { clearToken, saveToken } from "@/lib/api";
import { getFastMoonRole, getRoleLabel, getFastMoonAccountType, getAccountTypeLabel, getAccountHomePath, type FastMoonUser } from "@/lib/roles";
import { GravatarAvatar } from "@/components/gravatar-avatar";

export function SiteHeader() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [user, setUser] = useState<FastMoonUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const saved = window.localStorage.getItem("fastmoon_theme");
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;

    let active = true;
    const syncUser = async () => {
      try {
        const current = await account.get();
        if (!active) return;
        saveToken();
        setUser(current as FastMoonUser);
      } catch {
        if (!active) return;
        clearToken();
        setUser(null);
      } finally {
        if (active) setAuthReady(true);
      }
    };
    const onAuthChange = () => { void syncUser(); };

    void syncUser();
    window.addEventListener("storage", onAuthChange);
    window.addEventListener("fastmoon:auth-changed", onAuthChange);
    return () => {
      active = false;
      window.removeEventListener("storage", onAuthChange);
      window.removeEventListener("fastmoon:auth-changed", onAuthChange);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("fastmoon_theme", next);
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="فست‌مون، صفحه اصلی">
          <span className="brand-mark"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg`} alt="" /></span>
          <span className="brand-copy"><strong>FastMoon</strong><small>سامانه انتشار آزمون</small></span>
        </Link>
        <nav className="main-nav" aria-label="ناوبری اصلی">
          <Link href="/#features">امکانات</Link>
          <Link href="/#workflow">نحوه کار</Link>
          <Link href="/support/">پشتیبانی</Link>
          <Link href="/privacy/">حریم خصوصی</Link>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="mobile-nav-toggle"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "بستن منو" : "باز کردن منو"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"}`} aria-hidden="true" />
          </button>
          <button className="theme-toggle" onClick={toggleTheme} aria-label="تغییر پوسته" title="تغییر پوسته">
            <i className={theme === "light" ? "fa-solid fa-moon" : "fa-solid fa-sun"} aria-hidden="true" />
          </button>
          {user ? (
            <Link className="header-account" href={getAccountHomePath(user)} aria-label="مشاهده فضای حساب">
              <GravatarAvatar className="account-avatar" userId={user.$id} email={user.email} name={user.name} size={80} />
              <span className="account-meta">
                <strong>{user.name || "حساب من"}</strong>
                <small>{getFastMoonRole(user) !== "member" ? getRoleLabel(getFastMoonRole(user)) : getAccountTypeLabel(getFastMoonAccountType(user))}</small>
              </span>
              <i className="fa-solid fa-chevron-left account-chevron" aria-hidden="true" />
            </Link>
          ) : authReady ? (
            <>
              <Link className="button button-small button-quiet header-login" href="/login/">
                <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" /> ورود
              </Link>
              <Link className="button button-small button-primary" href="/login/?mode=setup">
                ساخت آزمون <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <span className="header-auth-loading" aria-label="در حال بررسی حساب" />
          )}
        </div>
      </div>
      <nav
        id="mobile-navigation"
        className={`mobile-nav ${mobileMenuOpen ? "is-open" : ""}`}
        aria-label="ناوبری موبایل"
        aria-hidden={!mobileMenuOpen}
      >
        <div className="container mobile-nav-inner">
          <Link href="/#features" onClick={() => setMobileMenuOpen(false)}>امکانات</Link>
          <Link href="/#workflow" onClick={() => setMobileMenuOpen(false)}>نحوه کار</Link>
          <Link href="/support/" onClick={() => setMobileMenuOpen(false)}>پشتیبانی</Link>
          <Link href="/privacy/" onClick={() => setMobileMenuOpen(false)}>حریم خصوصی</Link>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand"><span className="footer-orbit"><i className="fa-solid fa-moon" aria-hidden="true" /></span><strong>FastMoon</strong><span>آزمون‌سازی، با نظم و دقت.</span></div>
        <div className="footer-links">
          <Link href="/support/"><i className="fa-solid fa-headset" aria-hidden="true" /> پشتیبانی</Link>
          <Link href="/privacy/">حریم خصوصی</Link>
        </div>
        <small>© {new Date().getFullYear()} FastMoon. تمامی حقوق محفوظ است.</small>
      </div>
    </footer>
  );
}


export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-transition">
      {children}
    </div>
  );
}
