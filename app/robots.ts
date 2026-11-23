import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/marketing/site-copy';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/about', '/contact', '/privacy', '/llms.txt', '/sitemap.xml'],
      disallow: [
        '/api/',
        '/reader',
        '/today',
        '/all',
        '/read-later',
        '/sources/',
        '/folders/',
        '/boards/',
        '/articles/',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
