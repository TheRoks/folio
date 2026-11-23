import Script from 'next/script';

export function ThemeInitScript({ nonce }: { nonce: string | null }) {
  if (!nonce) return null;

  return <Script src="/theme-init.js" strategy="beforeInteractive" nonce={nonce} />;
}
