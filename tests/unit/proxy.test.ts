import { NextRequest } from 'next/server';
import { expect, it } from 'vitest';
import { proxy } from '@/proxy';

it('lets mobile handlers return their own response for requests without a session cookie', () => {
  const response = proxy(new NextRequest('http://localhost:3000/api/mobile/v1/overview'));
  expect(response.headers.get('location')).toBeNull();
});

it('redirects signed-out browser navigation to the login page', () => {
  const response = proxy(new NextRequest('http://localhost:3000/transactions'));
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe('http://localhost:3000/login');
});
