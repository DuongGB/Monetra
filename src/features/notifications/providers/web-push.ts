import { request } from 'node:https';
import { createHash } from 'node:crypto';
import { generateRequestDetails } from 'web-push';
import { resolvePushEndpoint, UnsafePushEndpointError } from './endpoint';
import { classifyHttpStatus } from './expo';
import type { SendOutcome } from './types';
import type { PushMessage, RegistrationInput } from '../contract';

export async function sendWebPush(input: Extract<RegistrationInput, { platform: 'web' }>, message: PushMessage): Promise<SendOutcome> {
  const { WEB_PUSH_PUBLIC_KEY: publicKey, WEB_PUSH_PRIVATE_KEY: privateKey, WEB_PUSH_SUBJECT: subject } = process.env;
  if (!publicKey || !privateKey || !subject) return { status: 'failed' };
  let target: Awaited<ReturnType<typeof resolvePushEndpoint>>;
  try { target = await resolvePushEndpoint(input.endpoint); } catch (error) { return { status: error instanceof UnsafePushEndpointError ? 'invalid' : 'retryable' }; }
  const ttl = Math.floor((Date.parse(message.expiresAt) - Date.now()) / 1000);
  if (ttl <= 0) return { status: 'failed' };
  try {
    const details = generateRequestDetails(input, JSON.stringify(message), {
      vapidDetails: { subject, publicKey, privateKey }, TTL: ttl,
      topic: createHash('sha256').update(message.tag).digest('base64url').slice(0, 32),
    });
    return await new Promise<SendOutcome>(resolve => {
      const timer = setTimeout(() => { req.destroy(); resolve({ status: 'unknown' }); }, 5000);
      const req = request(target.url, {
        method: 'POST', headers: details.headers, agent: false, family: target.family,
        lookup: (_hostname, _options, callback) => callback(null, target.address, target.family),
      }, response => {
        clearTimeout(timer); response.destroy(); // No redirects; response bodies are never needed.
        const outcome = classifyHttpStatus(response.statusCode ?? 0);
        if (outcome.status === 'retryable') {
          const raw = response.headers['retry-after'];
          const value = Array.isArray(raw) ? raw[0] : raw;
          const retry = value && /^\d+$/.test(value) ? Number(value) : value ? Math.ceil((Date.parse(value) - Date.now()) / 1000) : 60;
          resolve({ status: 'retryable', retryAfterSeconds: Number.isFinite(retry) ? Math.max(60, retry) : 60 });
        } else resolve(outcome);
      });
      req.on('error', () => { clearTimeout(timer); resolve({ status: 'unknown' }); });
      req.end(details.body);
    });
  } catch { return { status: 'failed' }; }
}
