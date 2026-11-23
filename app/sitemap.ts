import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/marketing/site-copy';

const publicPages = ['', '/about', '/contact', '/privacy'];
const lastModified = new Date('2026-11-23T00:00:00.000Z');

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified,
  }));
}
