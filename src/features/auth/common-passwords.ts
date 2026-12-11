// Small local fast-rejection list drawn from common password patterns; the
// Pwned Passwords range check provides the maintained breach corpus.
export const commonPasswords = new Set([
  'passwordpassword', 'password123456789', '123456789012345', '1234567890123456',
  'qwertyuiopasdfgh', 'iloveyouiloveyou', 'adminadminadmin', 'letmeinletmeinletmein',
]);
