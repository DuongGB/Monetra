import type { AssistantIntent } from './schema';

export function foldVietnamese(text: string): string {
  return text
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd');
}

function normalizeQuestion(question: string): string {
  return foldVietnamese(question)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const credentialTerms =
  /\b(mat khau|password|passcode|otp|ma pin|pin code|cvv|cvc|ma xac thuc|verification code|recovery code|ma khoi phuc|api key|khoa api|token|cookie|session id|phien dang nhap|so the|card number|so tai khoan ngan hang|bank account number|email dang nhap|sign in email|login email|email cua toi|my email)\b/;
const credentialHelp = /\b(doi|thay doi|dat lai|quen|bao ve|change|update|reset|forgot|protect)\b/;
const credentialRequest =
  /\b(cua toi|cua minh|cua ban|hien thi|cho (toi|minh)|lay|tiet lo|my|your|show|reveal|retrieve|give me the)\b/;
const credentialValue =
  /\b(?:sk-[\w-]{20,}|eyJ[\w-]+\.[\w-]+\.[\w-]+|bearer\s+[\w.-]{12,})\b|\b(?:password|passcode|otp|cvv|cvc|token|api[ _-]?key|mật khẩu|mat khau)\s*[:=]\s*\S+/i;

export function mentionsSecurityInformation(question: string): boolean {
  if (credentialValue.test(question)) return true;
  const text = normalizeQuestion(question);
  if (!credentialTerms.test(text)) return false;
  if (credentialHelp.test(text) && !/\b(reveal|retrieve|tiet lo|hien thi)\b/.test(text))
    return false;
  // A definition or recipe can use the same words as a request for a credential.
  return credentialRequest.test(text) && !/^(what is an? |dinh nghia |giai thich )/.test(text);
}

const appReference =
  /\b(monetra|this app|the app|your app|within the app|ung dung nay|ung dung cua ban|trong app|tren app|trong ung dung|tren ung dung)\b/;
const personalFinance =
  /\b(?:my (?:account|wallets?|balance|transactions?|income|spending|expenses?|bank|settings|preferences|profile)|(?:tai khoan|vi|so du|giao dich|thu nhap|chi tieu|cai dat|ho so) (?:cua )?(?:toi|minh)|(?:i|toi|minh) (?:have )?(?:spent|earned|spend|earn|paid|da chi|da thu|tieu|thu duoc))\b/;
const financeLookup =
  /\b(?:so du vi|sao ke|tong (?:thu|chi)|(?:them|sua|xoa|loc) giao dich|giao dich gan (?:day|nhat)|(?:wallet|account) balance|(?:add|edit|delete|filter) (?:a )?transactions?|(?:sync|import) bank transactions|recent transactions|income (?:today|yesterday|this month|last month)|spending (?:today|yesterday|this month|last month))\b/;
const followUp = /^(?:con|the con|vay con|what about|how about|and|same)\b/;

export function requiresVerifiedAnswer(question: string, previousQuestions?: string[]): boolean {
  const text = normalizeQuestion(question);
  return (
    appReference.test(text) ||
    personalFinance.test(text) ||
    (financeLookup.test(text) && !/^(what is an? |dinh nghia |giai thich )/.test(text)) ||
    (followUp.test(text) &&
      (previousQuestions?.some((previous) => requiresVerifiedAnswer(previous)) ?? false))
  );
}

const commonQuestions = new Map<string, AssistantIntent>(
  (
    [
      {
        intent: { kind: 'conversation', topic: 'identity' },
        phrases: ['ban la ai', 'ban la ai vay', 'ban la gi', 'who are you', 'what are you'],
      },
      {
        intent: { kind: 'conversation', topic: 'capabilities' },
        phrases: ['ban co the lam gi', 'ban giup duoc gi', 'what can you do', 'how can you help'],
      },
      {
        intent: { kind: 'conversation', topic: 'greeting' },
        phrases: ['chao', 'xin chao', 'chao ban', 'hi', 'hello', 'hey'],
      },
      {
        intent: { kind: 'conversation', topic: 'thanks' },
        phrases: ['cam on', 'cam on ban', 'thank you', 'thanks'],
      },
      {
        intent: { kind: 'account', topic: 'profile' },
        phrases: [
          'toi la ai',
          'ten cua toi la gi',
          'ten hien thi cua toi la gi',
          'my profile',
          'what is my name',
          'who am i',
        ],
      },
      {
        intent: { kind: 'account', topic: 'wallets' },
        phrases: [
          'toi co nhung vi nao',
          'liet ke vi cua toi',
          'vi cua toi',
          'list my wallets',
          'what wallets do i have',
        ],
      },
      {
        intent: { kind: 'guide', topic: 'change-password' },
        phrases: [
          'cach doi mat khau',
          'doi mat khau o dau',
          'lam sao de doi mat khau',
          'how do i change my password',
          'how to change my password',
        ],
      },
    ] satisfies { intent: AssistantIntent; phrases: string[] }[]
  ).flatMap(({ intent, phrases }) => phrases.map((phrase) => [phrase, intent] as const)),
);

export function matchCommonQuestion(question: string): AssistantIntent | undefined {
  if (mentionsSecurityInformation(question)) return { kind: 'restricted' };

  return commonQuestions.get(normalizeQuestion(question));
}
