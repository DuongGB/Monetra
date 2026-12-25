import { describe, expect, it } from 'vitest';
import { buildSafeAreaCssScript, parseChromeMessage } from '../../apps/mobile/src/chrome-bridge';

const ORIGIN = 'https://monetra.example.com';

describe('buildSafeAreaCssScript', () => {
  it('sets CSS variables immediately when documentElement exists', () => {
    const props: Record<string, string> = {};
    const mockDoc = {
      documentElement: {
        style: {
          setProperty(key: string, value: string) {
            props[key] = value;
          },
        },
      },
      addEventListener() {},
    };
    const script = buildSafeAreaCssScript(59.4, 34.2);
    new Function('document', script)(mockDoc);
    expect(props).toEqual({
      '--monetra-safe-top': '59px',
      '--monetra-safe-bottom': '34px',
    });
  });

  it('does not throw when documentElement is null at AtDocumentStart and applies on DOMContentLoaded', () => {
    const props: Record<string, string> = {};
    const listeners: Record<string, () => void> = {};
    const mockDoc: {
      documentElement: null | { style: { setProperty: (k: string, v: string) => void } };
      addEventListener: (event: string, cb: () => void) => void;
    } = {
      documentElement: null,
      addEventListener(event, cb) {
        listeners[event] = cb;
      },
    };
    const script = buildSafeAreaCssScript(47, 20);
    expect(() => new Function('document', script)(mockDoc)).not.toThrow();
    expect(listeners.DOMContentLoaded).toBeTypeOf('function');

    mockDoc.documentElement = {
      style: {
        setProperty(key, value) {
          props[key] = value;
        },
      },
    };
    listeners.DOMContentLoaded!();
    expect(props).toEqual({
      '--monetra-safe-top': '47px',
      '--monetra-safe-bottom': '20px',
    });
  });

  it('sanitizes non-finite insets (NaN / Infinity) to 0px', () => {
    const props: Record<string, string> = {};
    const mockDoc = {
      documentElement: {
        style: {
          setProperty(key: string, value: string) {
            props[key] = value;
          },
        },
      },
      addEventListener() {},
    };
    const script = buildSafeAreaCssScript(Number.NaN, Number.POSITIVE_INFINITY);
    new Function('document', script)(mockDoc);
    expect(props).toEqual({
      '--monetra-safe-top': '0px',
      '--monetra-safe-bottom': '0px',
    });
  });
});

describe('parseChromeMessage', () => {
  it('accepts valid chrome updates from the trusted origin (with or without nonce)', () => {
    const raw = JSON.stringify({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0c1632',
    });
    expect(parseChromeMessage(raw, `${ORIGIN}/login`, ORIGIN)).toEqual({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0c1632',
    });

    const withNonce = JSON.stringify({
      channel: 'monetra-chrome',
      statusBarStyle: 'dark',
      backgroundColor: '#f6f4ef',
      nonce: 'abc-123',
    });
    expect(parseChromeMessage(withNonce, `${ORIGIN}/`, ORIGIN, 'abc-123')).toEqual({
      channel: 'monetra-chrome',
      statusBarStyle: 'dark',
      backgroundColor: '#f6f4ef',
      nonce: 'abc-123',
    });
    expect(parseChromeMessage(withNonce, `${ORIGIN}/`, ORIGIN, 'wrong-nonce')).toBeNull();
    expect(parseChromeMessage(raw, `${ORIGIN}/login`, ORIGIN, 'abc-123')).toBeNull();
  });

  it('rejects untrusted origins', () => {
    const raw = JSON.stringify({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0c1632',
    });
    expect(parseChromeMessage(raw, 'https://evil.example/login', ORIGIN)).toBeNull();
  });

  it('rejects malformed hex colors, invalid statusBarStyle, extra keys, and oversized payloads', () => {
    expect(
      parseChromeMessage(
        JSON.stringify({
          channel: 'monetra-chrome',
          statusBarStyle: 'auto',
          backgroundColor: '#0c1632',
        }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      parseChromeMessage(
        JSON.stringify({
          channel: 'monetra-chrome',
          statusBarStyle: 'light',
          backgroundColor: 'red',
        }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(
      parseChromeMessage(
        JSON.stringify({
          channel: 'monetra-chrome',
          statusBarStyle: 'light',
          backgroundColor: '#0c1632',
          extra: true,
        }),
        `${ORIGIN}/login`,
        ORIGIN,
      ),
    ).toBeNull();
    expect(parseChromeMessage('x'.repeat(513), `${ORIGIN}/login`, ORIGIN)).toBeNull();
  });
});
