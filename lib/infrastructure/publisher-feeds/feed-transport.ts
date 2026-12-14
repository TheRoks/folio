import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import ipaddr from 'ipaddr.js';

const feedSizeLimit = 10 * 1024 * 1024;
function publicAddress(address: string) {
  try {
    let ip = ipaddr.parse(address);
    if (ip.kind() === 'ipv6' && (ip as ipaddr.IPv6).isIPv4MappedAddress())
      ip = (ip as ipaddr.IPv6).toIPv4Address();
    return ip.range() === 'unicast';
  } catch {
    return false;
  }
}
type DownloadMode = 'feed' | 'image';
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif']);
async function download(
  input: string,
  redirects = 0,
  mode: DownloadMode = 'feed',
  deadline = Infinity,
): Promise<{ body: Buffer; type: string }> {
  if (redirects > 4) throw new Error('Too many redirects.');
  if (Date.now() >= deadline) throw new Error('Request timed out.');
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error('Enter a valid URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Only HTTP and HTTPS URLs are allowed.');
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  let dnsTimer: ReturnType<typeof setTimeout> | undefined;
  let addresses;
  try {
    addresses = await Promise.race([
      dns.lookup(hostname, { all: true, verbatim: true }),
      new Promise<never>((_, reject) => {
        dnsTimer = setTimeout(
          () => reject(new Error('DNS lookup timed out.')),
          Math.min(10000, deadline - Date.now()),
        );
      }),
    ]);
  } catch {
    throw new Error('Could not resolve the host.');
  } finally {
    if (dnsTimer) clearTimeout(dnsTimer);
  }
  if (!addresses.length || addresses.some(({ address }) => !publicAddress(address)))
    throw new Error('This address is not publicly accessible.');
  const chosen = addresses[0];
  if (!chosen) throw new Error('This address is not publicly accessible.');
  const timeout = Math.min(10000, deadline - Date.now());
  if (timeout <= 0) throw new Error('Request timed out.');
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).get(
      url,
      {
        family: chosen.family,
        headers: {
          'User-Agent': 'FeedsReader/1.0',
          Accept:
            mode === 'feed'
              ? 'application/rss+xml, application/atom+xml, application/feed+json, application/json;q=0.9, application/xml, text/xml, */*;q=0.8'
              : 'image/avif, image/webp, image/png, image/jpeg, image/gif',
        },
        lookup: (_host, _options, callback) => callback(null, chosen.address, chosen.family),
      },
      (response) => {
        if (
          response.statusCode &&
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location
        ) {
          response.resume();
          try {
            download(
              new URL(response.headers.location, url).toString(),
              redirects + 1,
              mode,
              deadline,
            ).then(resolve, reject);
          } catch {
            reject(new Error('Invalid redirect.'));
          }
          return;
        }
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`Request returned HTTP ${response.statusCode}.`));
          return;
        }
        const contentType = response.headers['content-type'] || '';
        const type = (contentType.split(';')[0] ?? '').trim().toLowerCase();
        if (mode === 'image' && !imageTypes.has(type)) {
          response.resume();
          reject(new Error('Unsupported image type.'));
          return;
        }
        const maxSize = mode === 'image' ? 5 * 1024 * 1024 : feedSizeLimit;
        let size = 0;
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxSize) {
            request.destroy(
              new Error(
                mode === 'feed'
                  ? 'This source’s feed is larger than 10 MiB, so it could not be refreshed. Your existing articles are still available. Try a smaller feed from the same publisher.'
                  : 'Image exceeds the 5 MiB size limit.',
              ),
            );
          } else chunks.push(chunk);
        });
        response.on('end', () =>
          resolve({ body: Buffer.concat(chunks), type: mode === 'feed' ? contentType : type }),
        );
        response.on('error', reject);
      },
    );
    const timer = setTimeout(() => request.destroy(new Error('Request timed out.')), timeout);
    request.on('close', () => clearTimeout(timer));
    request.on('error', reject);
  });
}
export async function fetchArticleImage(url: string) {
  return download(url, 0, 'image');
}

export async function downloadFeed(url: string, deadline?: number) {
  return download(url, 0, 'feed', deadline);
}
