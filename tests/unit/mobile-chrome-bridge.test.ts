import { describe, expect, it } from 'vitest';
import { parseChromeMessage } from '../../apps/mobile/src/chrome-bridge';

const ORIGIN = 'https://monetra.example.com';

describe('parseChromeMessage', () => {
  it('accepts valid chrome updates from the trusted origin', () => {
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
