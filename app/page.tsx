import Link from "next/link";

const features = [
  { number: "01", title: "چهارگزینه‌ای", text: "گزینه‌ها را تعریف کن، پاسخ صحیح را مشخص کن و نمره‌دهی خودکار بگیر.", icon: "fa-solid fa-list-check" },
  { number: "02", title: "پاسخ کوتاه", text: "پاسخ‌های قابل‌قبول را تعیین کن تا ارزیابی پاسخ‌های دقیق خودکار انجام شود.", icon: "fa-solid fa-keyboard" },
  { number: "03", title: "تشریحی", text: "پاسخ کامل دانش‌آموز را دریافت کن و بعداً در پنل، نمره را ثبت کن.", icon: "fa-solid fa-file-lines" },
  { number: "04", title: "لینک اختصاصی", text: "هر آزمون یک لینک مستقل دارد؛ آن را ارسال کن تا شرکت‌کنندگان وارد شوند.", icon: "fa-solid fa-link" },
];

export default function HomePage() {
  return (
    <>
      <section className="hero-section">
        <div className="hero-glow hero-glow-a" /><div className="hero-glow hero-glow-b" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> سامانه حرفه‌ای طراحی و انتشار آزمون</div>
            <h1>آزمونت را بساز.<br /><span>با اطمینان منتشر کن.</span></h1>
            <p className="hero-description">FastMoon راهی ساده و دقیق برای ساخت آزمون‌های آنلاین است؛ از سؤال چهارگزینه‌ای تا پاسخ تشریحی، همه‌چیز در یک فضای منظم و حرفه‌ای.</p>
            <div className="hero-actions">
              <Link href="/login/?mode=setup" className="button button-primary button-large">ساخت اولین آزمون <i className="fa-solid fa-arrow-left" aria-hidden="true" /></Link>
              <a href="#workflow" className="button button-outline button-large">ببین چطور کار می‌کند</a>
            </div>
            <div className="hero-proof"><span className="proof-check"><i className="fa-solid fa-check" aria-hidden="true" /></span><span>بدون نصب برای شرکت‌کنندگان</span><i /> <span>لینک مستقل برای هر آزمون</span></div>
          </div>
          <div className="hero-visual" aria-label="پیش‌نمایش یک آزمون آنلاین">
            <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
            <div className="preview-card preview-main">
              <div className="preview-top"><span className="preview-kicker">FASTMOON / EXAM</span><span className="live-pill"><i /> فعال</span></div>
              <div className="preview-heading">آزمون میان‌ترم علوم</div>
              <div className="preview-sub">فصل انرژی و تبدیل‌های آن</div>
              <div className="preview-progress"><span style={{ width: "62%" }} /></div>
              <div className="preview-meta"><span>سؤال ۵ از ۸</span><span>۱۸:۴۲ باقی‌مانده</span></div>
              <div className="preview-question">کدام گزینه نمونه‌ای از تبدیل انرژی است؟</div>
              <div className="preview-option selected"><b>الف</b><span>تبدیل انرژی الکتریکی به نور</span><i className="fa-solid fa-check" aria-hidden="true" /></div>
              <div className="preview-option"><b>ب</b><span>افزایش جرم یک جسم</span></div>
              <div className="preview-option"><b>ج</b><span>تغییر رنگ بدون واکنش</span></div>
              <div className="preview-option"><b>د</b><span>ثابت ماندن دما</span></div>
              <div className="preview-bottom"><span>پاسخ‌ها ذخیره می‌شوند</span><span className="preview-next">سؤال بعدی <i className="fa-solid fa-arrow-left" aria-hidden="true" /></span></div>
            </div>
            <div className="floating-note note-top"><span className="note-icon"><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" /></span><span><strong>نتیجه‌گیری هوشمند</strong><small>نمره‌دهی خودکار تستی</small></span></div>
            <div className="floating-note note-bottom"><span className="note-icon note-link"><i className="fa-solid fa-link" aria-hidden="true" /></span><span><strong>لینک آماده است</strong><small>برای اشتراک‌گذاری</small></span></div>
            <div className="visual-star star-a"><i className="fa-solid fa-star" aria-hidden="true" /></div><div className="visual-star star-b"><i className="fa-regular fa-star" aria-hidden="true" /></div>
          </div>
        </div>
        <div className="container hero-bottom-line"><span>DESIGNED FOR CLEAR ASSESSMENT</span><span className="line" /><span>01 — 04</span></div>
      </section>

      <section className="section features-section" id="features">
        <div className="container">
          <div className="section-heading"><div><div className="eyebrow eyebrow-muted">امکانات اصلی</div><h2>هر نوع سؤالی، <span>یک تجربه منظم.</span></h2></div><p>از طراحی برگه آزمون تا دریافت پاسخ‌ها، ابزارهای ضروری در کنار هم قرار گرفته‌اند تا تمرکزت روی محتوای آزمون بماند.</p></div>
          <div className="feature-grid">
            {features.map((feature) => <article className="feature-card" key={feature.number}><div className="feature-card-top"><span className="feature-icon"><i className={feature.icon} aria-hidden="true" /></span><span className="feature-number">{feature.number}</span></div><h3>{feature.title}</h3><p>{feature.text}</p><div className="feature-card-line" /></article>)}
          </div>
        </div>
      </section>

      <section className="workflow-section" id="workflow">
        <div className="container workflow-grid">
          <div className="workflow-intro"><div className="eyebrow eyebrow-light">شروع تا انتشار</div><h2>سه مرحله تا<br /><span>آزمون آماده.</span></h2><p>فرآیند طراحی عمداً ساده نگه داشته شده؛ تنظیمات ضروری را انجام بده و لینک اختصاصی را در اختیار شرکت‌کنندگان قرار بده.</p><Link href="/login/?mode=setup" className="button button-light button-large">شروع ساخت آزمون <i className="fa-solid fa-arrow-left" aria-hidden="true" /></Link></div>
          <div className="steps-list">
            <div className="step-row"><div className="step-number">01</div><div><h3>آزمون را طراحی کن</h3><p>عنوان، توضیحات، زمان و سؤال‌ها را اضافه کن. نوع سؤال و نمره هر مورد قابل تنظیم است.</p></div><span className="step-arrow"><i className="fa-solid fa-arrow-down-left" aria-hidden="true" /></span></div>
            <div className="step-row"><div className="step-number">02</div><div><h3>منتشرش کن</h3><p>پس از انتشار، یک لینک اختصاصی ساخته می‌شود که می‌توانی آن را برای دیگران بفرستی.</p></div><span className="step-arrow"><i className="fa-solid fa-arrow-down-left" aria-hidden="true" /></span></div>
            <div className="step-row"><div className="step-number">03</div><div><h3>پاسخ‌ها را مدیریت کن</h3><p>پاسخ‌های تستی و کوتاه خودکار ارزیابی می‌شوند؛ سؤال‌های تشریحی در پنل قابل بررسی‌اند.</p></div><span className="step-arrow"><i className="fa-solid fa-check" aria-hidden="true" /></span></div>
          </div>
        </div>
      </section>

      <section className="closing-section"><div className="container closing-card"><div><div className="eyebrow eyebrow-muted">FASTMOON / READY</div><h2>اولین آزمونت را منتشر کن.</h2><p>یک فضای مرتب برای ساخت و مدیریت آزمون‌هایت آماده است.</p></div><Link href="/login/?mode=setup" className="button button-primary button-large">ساخت حساب آزمون‌ساز <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></Link><div className="closing-moon"><i className="fa-solid fa-moon" aria-hidden="true" /></div></div></section>
    </>
  );
}
