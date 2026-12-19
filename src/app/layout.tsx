import type { Metadata, Viewport } from 'next';
import Session from '@/features/session/Session';
import '@fontsource-variable/vazirmatn';
import '@/styles/base.css';
import '@/styles/access.css';
import '@/styles/workspace.css';
import '@/styles/records.css';
import '@/styles/lists.css';
import '@/styles/overview.css';
import '@/styles/modal.css';
import '@/styles/calendar.css';

export const metadata: Metadata = {
  title: 'کلاینترا | Clientra',
  description: 'مدیریت فروش، انبار و مشتریان',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content',
};
// Apply the palette before first paint, including on direct links and the login screen.
const initTheme = `(()=>{let t;try{t=localStorage.getItem('clientra:theme')}catch{}document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})()`;
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initTheme }} /></head>
      <body><Session>{children}</Session></body>
    </html>
  );
}
