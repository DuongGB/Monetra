const localHost =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\]|[\w-]+\.local)$/;

export function parseWebUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

export function getWebsiteOrigin(value: string | undefined, development: boolean): string | null {
  const url = value ? parseWebUrl(value) : null;
  if (!url || url.href !== `${url.origin}/`) return null;
  if (url.protocol === 'https:') return url.origin;
  return development && localHost.test(url.hostname) ? url.origin : null;
}
