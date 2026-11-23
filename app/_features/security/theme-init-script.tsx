import Script from 'next/script';
import { headers } from 'next/headers';

export async function ThemeInitScript() {
  const nonce = (await headers()).get('x-nonce');
  if (!nonce) return null;

  return <Script src="/theme-init.js" strategy="beforeInteractive" nonce={nonce} />;
}
