import { AsyncLocalStorage } from 'node:async_hooks';

const authorization = new AsyncLocalStorage<{ userId: string; operation: string }>();
export function withVerifiedSecurityMutation<T>(userId: string, operation: string, action: () => Promise<T>): Promise<T> {
  return authorization.run({ userId, operation }, action);
}
export function isSecurityMutationAuthorized(userId: string, operation: string): boolean {
  const proof = authorization.getStore();
  return proof?.userId === userId && proof.operation === operation;
}
