import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef1f6' },
    { media: '(prefers-color-scheme: dark)', color: '#060709' },
  ],
};

export const metadata: Metadata = {
  title: 'ZenClock — Interactive Focus Aquarium, Timer & Observatory',
  description:
    'Production-grade focus suite engineered with Liquid Glass design, 2D ASCII LED-matrix interactive aquarium, 18 dark & light color palettes, real focus analytics, 100 book-inspired wisdom entries, analog clock, and IP-based weather.',
  keywords: ['timer', 'pomodoro', 'stopwatch', 'focus analytics', 'aquarium', 'analog clock', 'zenclock'],
  authors: [{ name: 'Mahir Ahmed', url: 'https://mahir966.github.io/ME/' }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" data-palette="midnight" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-slate-500/30">
        {children}
      </body>
    </html>
  );
}
