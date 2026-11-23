import type { Metadata, Viewport } from 'next';
import { DM_Sans, Inter, Merriweather, Noto_Sans, Playfair_Display } from 'next/font/google';
import { siteUrl } from '@/lib/marketing/site-copy';
import './styles.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});
const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair-display',
  display: 'swap',
});
const merriweather = Merriweather({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-merriweather',
  display: 'swap',
  preload: false,
});
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});
const notoSans = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-sans',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Folio — a personal RSS, Atom & JSON Feed reader',
  description:
    'Follow trusted sources, organize articles, and read RSS, Atom, and JSON Feed subscriptions at your own pace.',
  applicationName: 'Folio',
  openGraph: {
    title: 'Folio — a personal RSS, Atom & JSON Feed reader',
    description:
      'Follow trusted sources, organize articles, and read RSS, Atom, and JSON Feed subscriptions at your own pace.',
    siteName: 'Folio',
    type: 'website',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Folio, a quieter way to read the web',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Folio — a personal RSS, Atom & JSON Feed reader',
    description: 'Follow trusted sources, organize articles, and read at your own pace.',
    images: ['/opengraph-image'],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f8f5' },
    { media: '(prefers-color-scheme: dark)', color: '#15151f' },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${playfairDisplay.variable} ${merriweather.variable} ${inter.variable} ${notoSans.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('folio:theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(z)document.cookie='folio_timezone='+encodeURIComponent(z)+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'')}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
