"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

const faqs = [
  {
    question: "چطور آزمون جدید بسازم؟",
    answer: "وارد حساب مدیر شو و از داشبورد، عنوان آزمون و سؤال‌ها را ثبت کن. پس از ذخیره، می‌توانی آزمون را منتشر و لینک آن را کپی کنی.",
  },
  {
    question: "چطور پاسخ‌های شرکت‌کنندگان را ببینم؟",
    answer: "در داشبورد، مقابل آزمون موردنظر روی «پاسخ‌ها» بزن. پاسخ‌های تشریحی تا زمان بررسی و ثبت نمره، در وضعیت انتظار باقی می‌مانند.",
  },
  {
    question: "چرا نمی‌توانم وارد داشبورد شوم؟",
    answer: "ابتدا مطمئن شو با حساب درست وارد شده‌ای. اگر نشست قبلی فعال است، از منوی پروفایل خارج شو و دوباره وارد حساب موردنظر شو.",
  },
];

export default function SupportPage() {
  const [topic, setTopic] = useState("");
  const [details, setDetails] = useState("");

  function openSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = new URL("https://github.com/hirad990/fastmoon/issues/new");
    url.searchParams.set("title", "FastMoon Support: " + topic.trim());
    url.searchParams.set("body", [
      "## شرح درخواست پشتیبانی",
      details.trim(),
      "",
      "---",
      "نسخه رابط: FastMoon Web",
      "لطفاً رمز عبور، توکن ورود، کدملی یا اطلاعات خصوصی دیگر را در درخواست قرار ندهید.",
    ].join("\n"));
    window.open(url.toString(), "_blank", "noopener,noreferrer");
  }

  return (
    <section className="support-section">
      <div className="container support-container">
        <div className="support-hero">
          <div className="eyebrow eyebrow-light"><i className="fa-solid fa-headset" aria-hidden="true" /> FASTMOON / SUPPORT</div>
          <h1>کنارت هستیم؛<br /><span>از سؤال تا راه‌حل.</span></h1>
          <p>پاسخ پرسش‌های رایج را ببین یا درخواست پشتیبانی ثبت کن.</p>
        </div>

        <div className="support-grid">
          <section className="panel support-faq">
            <div className="panel-heading">
              <div><span className="overline">HELP CENTER</span><h2>پرسش‌های متداول</h2></div>
              <span className="panel-symbol"><i className="fa-solid fa-circle-question" aria-hidden="true" /></span>
            </div>
            {faqs.map((item, index) => (
              <article className="support-faq-item" key={item.question}>
                <span className="support-faq-number">{String(index + 1).padStart(2, "0")}</span>
                <div><h3>{item.question}</h3><p>{item.answer}</p></div>
              </article>
            ))}
          </section>

          <section className="panel support-form-panel">
            <div className="panel-heading">
              <div><span className="overline">CONTACT SUPPORT</span><h2>ثبت درخواست</h2></div>
              <span className="panel-symbol"><i className="fa-solid fa-paper-plane" aria-hidden="true" /></span>
            </div>
            <form className="form-stack" onSubmit={openSupportRequest}>
              <label className="field">
                <span>موضوع درخواست</span>
                <input value={topic} onChange={(event) => setTopic(event.target.value)} required minLength={4} maxLength={120} placeholder="مثلاً مشکل ورود به حساب" />
              </label>
              <label className="field">
                <span>توضیحات</span>
                <textarea value={details} onChange={(event) => setDetails(event.target.value)} required minLength={10} maxLength={4000} rows={7} placeholder="مشکل یا سؤال خودت را توضیح بده…" />
              </label>
              <p className="support-privacy-hint"><i className="fa-solid fa-shield-halved" aria-hidden="true" /> اطلاعات محرمانه، رمز عبور یا توکن را ارسال نکن.</p>
              <button className="button button-primary button-large button-full" type="submit">
                ادامه در GitHub Issues <i className="fa-brands fa-github" aria-hidden="true" />
              </button>
            </form>
          </section>
        </div>
        <div className="support-back"><Link href="/"><i className="fa-solid fa-arrow-right" aria-hidden="true" /> بازگشت به صفحه اصلی</Link></div>
      </div>
    </section>
  );
}
