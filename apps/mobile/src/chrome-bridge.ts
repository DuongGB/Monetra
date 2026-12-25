export type NativeStatusBarStyle = 'light' | 'dark';

export interface ChromeBridgeMessage {
  channel: 'monetra-chrome';
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_KEYS = new Set(['channel', 'statusBarStyle', 'backgroundColor']);

export function buildSafeAreaCssScript(top: number, bottom: number): string {
  const safeTop = Math.max(0, Math.round(top));
  const safeBottom = Math.max(0, Math.round(bottom));
  return `(function(){var apply=function(){var r=document.documentElement;if(!r)return false;r.style.setProperty('--monetra-safe-top','${safeTop}px');r.style.setProperty('--monetra-safe-bottom','${safeBottom}px');return true;};if(!apply()){document.addEventListener('DOMContentLoaded',apply,{once:true});}})();true;`;
}

export function parseChromeMessage(
  raw: string,
  currentUrl: string,
  trustedOrigin: string,
): ChromeBridgeMessage | null {
  if (raw.length > 512) return null;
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
    return {
      channel: 'monetra-chrome',
      statusBarStyle: obj.statusBarStyle,
      backgroundColor: obj.backgroundColor,
    };
  } catch {
    return null;
  }
}
