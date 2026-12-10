import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

type Address = { address: string; family: number };
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a = 0, b = 0, c = 0] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  if (isIP(address) === 6) {
    const value = address.toLowerCase();
    return /^[23][0-9a-f]{3}:/.test(value) && !value.startsWith('2001:db8:') && !value.startsWith('2002:') && !/^2001:(?:0{1,4}|[01][0-9a-f]{0,2}):/.test(value);
  }
  return false;
}

export async function resolvePushEndpoint(raw: string, resolve: (host: string) => Promise<Address[]> = host => lookup(host, { all: true })) {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password || url.hash || isIP(url.hostname.replace(/^\[|\]$/g, '')) || url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) throw new Error('Unsafe push endpoint');
  const addresses = await resolve(url.hostname);
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new Error('Unsafe push address');
  return { url, address: addresses[0]!.address, family: addresses[0]!.family };
}
