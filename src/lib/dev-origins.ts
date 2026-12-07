/** Hostname patterns for Next.js `allowedDevOrigins` so LAN devices can load dev assets. */
export const DEV_ALLOWED_ORIGINS: string[] = [
  '127.0.0.1',
  '192.168.*.*',
  '10.*.*.*',
  ...Array.from({ length: 16 }, (_, index) => `172.${16 + index}.*.*`),
  '*.local',
];

const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const MDNS_LOCAL_PATTERN = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.local$/i;

function isPrivateIpv4(hostname: string): boolean {
  const match = IPV4_PATTERN.exec(hostname);
  if (!match) return false;

  const octets = match.slice(1).map(Number);
  if (octets.some((octet) => Number.isNaN(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  const [a, b] = octets as [number, number, number, number];
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/** Returns true when `origin` is an http(s) localhost, loopback, mDNS `.local`, or RFC1918 LAN origin. */
export function isPrivateLanOrigin(origin: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname === '[::1]') {
    return true;
  }

  if (MDNS_LOCAL_PATTERN.test(hostname)) {
    return true;
  }

  return isPrivateIpv4(hostname);
}

/**
 * Resolves additional trusted origins for Better Auth during local development
 * so mobile devices on the same LAN can sign in, sign up, and call auth endpoints.
 */
export function resolveDevTrustedOrigins(
  request: Request | undefined,
  options: { isProduction: boolean } = { isProduction: process.env.NODE_ENV === 'production' },
): string[] {
  if (options.isProduction || !request) {
    return [];
  }

  const candidates = new Set<string>();
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    candidates.add(originHeader);
  }

  const refererHeader = request.headers.get('referer');
  if (refererHeader) {
    try {
      candidates.add(new URL(refererHeader).origin);
    } catch {
      // Ignore malformed Referer headers
    }
  }

  return Array.from(candidates).filter((candidate) => isPrivateLanOrigin(candidate));
}
