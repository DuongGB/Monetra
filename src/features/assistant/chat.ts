export const MAX_QUESTION_LENGTH = 500;
export const MAX_PREVIOUS_QUESTIONS = 2;

export const STARTER_QUESTIONS = [
  { id: 'add-transaction', question: 'Cách thêm giao dịch?' },
  { id: 'wallet-balance', question: 'Tổng số dư của tôi?' },
  { id: 'monthly-spending', question: 'Tháng này tôi đã chi bao nhiêu?' },
] as const;

export type StarterQuestionId = (typeof STARTER_QUESTIONS)[number]['id'];

export type AssistantReply = {
  text: string;
  containsWalletBalance: boolean;
  source?: { label: string; href: string };
};
