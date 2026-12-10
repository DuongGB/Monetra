import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

type Address = { address: string; family: number };
export class UnsafePushEndpointError extends Error {}
const globalV6 = new BlockList(); globalV6.addSubnet('2000::', 3, 'ipv6');
const reservedV6 = new BlockList();
reservedV6.addSubnet('2001::', 23, 'ipv6'); reservedV6.addSubnet('2001:db8::', 32, 'ipv6'); reservedV6.addSubnet('2002::', 16, 'ipv6'); reservedV6.addSubnet('3fff::', 20, 'ipv6');
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a = 0, b = 0, c = 0] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  if (isIP(address) === 6) {
    return globalV6.check(address, 'ipv6') && !reservedV6.check(address, 'ipv6');
  }
  return false;
}

export async function resolvePushEndpoint(raw: string, resolve: (host: string) => Promise<Address[]> = host => lookup(host, { all: true })) {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password || url.hash || isIP(url.hostname.replace(/^\[|\]$/g, '')) || url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) throw new UnsafePushEndpointError('Unsafe push endpoint');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([resolve(url.hostname), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('DNS timeout')), 5000); })]).finally(() => clearTimeout(timer));
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new UnsafePushEndpointError('Unsafe push address');
  return { url, address: addresses[0]!.address, family: addresses[0]!.family };
}
