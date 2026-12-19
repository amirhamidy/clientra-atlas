import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="empty">
      <h1>صفحه پیدا نشد</h1>
      <Link href="/" className="btn primary">بازگشت به نمای کلی</Link>
    </section>
  );
}
