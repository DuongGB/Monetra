export type NativeStatusBarStyle = 'light' | 'dark';

export interface NativeChromeState {
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

export interface ChromeBridgeMessage extends NativeChromeState {
  channel: 'monetra-chrome';
  nonce?: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_KEYS = new Set(['channel', 'statusBarStyle', 'backgroundColor', 'nonce']);

function sanitizeInsetPx(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

export function buildSafeAreaCssScript(top: number, bottom: number): string {
  const safeTop = sanitizeInsetPx(top);
  const safeBottom = sanitizeInsetPx(bottom);
  return `(function(){var apply=function(){var r=document.documentElement;if(!r)return false;r.style.setProperty('--monetra-safe-top','${safeTop}px');r.style.setProperty('--monetra-safe-bottom','${safeBottom}px');return true;};if(!apply()){document.addEventListener('DOMContentLoaded',apply,{once:true});}})();true;`;
}

export function parseChromeMessage(
  raw: string,
  currentUrl: string,
  trustedOrigin: string,
  nonce?: string,
): ChromeBridgeMessage | null {
  if (!trustedOrigin || trustedOrigin === 'null' || raw.length > 512) return null;
  try {
    if (new URL(currentUrl).origin !== trustedOrigin) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const obj = value as Record<string, unknown>;
    if (Object.keys(obj).some((key) => !ALLOWED_KEYS.has(key))) return null;
    if (obj.channel !== 'monetra-chrome') return null;
    if (obj.statusBarStyle !== 'light' && obj.statusBarStyle !== 'dark') return null;
    if (typeof obj.backgroundColor !== 'string' || !HEX_COLOR_RE.test(obj.backgroundColor)) {
      return null;
    }
    if (obj.nonce !== undefined && (typeof obj.nonce !== 'string' || obj.nonce.length > 128)) {
      return null;
    }
    if (nonce !== undefined && obj.nonce !== nonce) {
      return null;
    }
    const result: ChromeBridgeMessage = {
      channel: 'monetra-chrome',
      statusBarStyle: obj.statusBarStyle,
      backgroundColor: obj.backgroundColor,
    };
    if (typeof obj.nonce === 'string') result.nonce = obj.nonce;
    return result;
  } catch {
    return null;
  }
}
