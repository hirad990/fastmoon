"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function SiteHeader() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("fastmoon_theme");
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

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
          <Link href="/privacy/">حریم خصوصی</Link>
        </nav>
        <div className="header-actions">
          <button className="theme-toggle" onClick={toggleTheme} aria-label="تغییر پوسته" title="تغییر پوسته">
            {theme === "light" ? "☾" : "☀"}
          </button>
          <Link className="button button-small button-quiet header-login" href="/login/">ورود مدیر</Link>
          <Link className="button button-small button-primary" href="/login/?mode=setup">ساخت آزمون <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand"><span className="footer-orbit">✦</span><strong>FastMoon</strong><span>آزمون‌سازی، با نظم و دقت.</span></div>
        <div className="footer-links"><Link href="/privacy/">حریم خصوصی</Link><a href="mailto:support@fastmoon.example">پشتیبانی</a></div>
        <small>© {new Date().getFullYear()} FastMoon. تمامی حقوق محفوظ است.</small>
      </div>
    </footer>
  );
}
