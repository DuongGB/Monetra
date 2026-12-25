export const MIN_PASSWORD_LENGTH = 15;
export const MAX_PASSWORD_LENGTH = 128;
// Bound raw input separately; policy is measured after the verifier's NFKC.
export const MAX_PASSWORD_INPUT_LENGTH = 1024;
export function passwordCharacterCount(value: string): number { return Array.from(value.normalize('NFKC')).length; }
