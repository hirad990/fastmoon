import Link from "next/link";
export default function NotFound() { return <section className="take-section"><div className="container take-card take-empty"><span className="empty-moon">404</span><h1>این صفحه پیدا نشد.</h1><p>آدرسی که وارد کرده‌ای وجود ندارد یا جابه‌جا شده است.</p><Link href="/" className="button button-primary">بازگشت به صفحه اصلی</Link></div></section>; }
