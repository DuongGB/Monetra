// Explicit test-process preload. No production environment switch can bypass
// password screening. Boundary tests exercise the real screening parser.
const originalFetch = globalThis.fetch;
globalThis.fetch = (input, init) => String(input).startsWith('https://api.pwnedpasswords.com/range/')
  ? Promise.resolve(new Response(`${'A'.repeat(35)}:0\r\n`))
  : originalFetch(input, init);
