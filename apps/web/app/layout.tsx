import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { Inter, IBM_Plex_Mono } from 'next/font/google';

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500'],
  variable: '--font-plex-mono',
});

const description =
  'Log trades by voice. An AI coach reviews each one against your own trading plan and cites its sources. Try the demo, no sign-up.';

export const metadata: Metadata = {
  // Absolute URLs for the preview image: link previews are fetched from outside the app.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ai-trading-journal-ruby.vercel.app'),
  title: 'Trading Journal — AI coach for traders',
  description,
  openGraph: {
    title: 'Trading Journal — an AI coach that checks every trade against your plan',
    description,
    siteName: 'Trading Journal',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  colorScheme: 'only light',
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className={`${inter.variable} ${plexMono.variable} font-sans antialiased`}>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
