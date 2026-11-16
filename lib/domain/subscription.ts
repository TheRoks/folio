/** The canonical address used to identify a user's subscription. */
declare const subscriptionUrlBrand: unique symbol;
export type SubscriptionUrl = string & { readonly [subscriptionUrlBrand]: true };

/**
 * Normalize subscription identity before checking for duplicates or persisting it.
 * Fragments are removed because HTTP requests never send them to the publisher.
 */
export function normalizeSubscriptionUrl(value: unknown): SubscriptionUrl {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048)
    throw new Error('Enter a valid feed URL.');

  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
      throw new Error('Enter a valid feed URL.');
    url.hash = '';
    if (url.href.length > 2048) throw new Error('Enter a valid feed URL.');
    return url.href as SubscriptionUrl;
  } catch {
    throw new Error('Enter a valid feed URL.');
  }
}

export type Subscription = {
  id: string;
  url: SubscriptionUrl;
  title: string;
  folderId: string | null;
};
