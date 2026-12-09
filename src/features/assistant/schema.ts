import { z } from 'zod';
import { periodPresetSchema } from '@/features/reports/schema';
import { parseMonthRange } from '@/lib/date';
import { MAX_PREVIOUS_QUESTIONS, MAX_QUESTION_LENGTH } from './chat';

const questionSchema = z.string().trim().min(1).max(MAX_QUESTION_LENGTH);

export const assistantRequestSchema = z.strictObject({
  question: questionSchema,
  previousQuestions: z.array(questionSchema).max(MAX_PREVIOUS_QUESTIONS).optional(),
  balancesHidden: z.boolean().optional(),
});

export type AssistantRequest = z.infer<typeof assistantRequestSchema>;

export const assistantSubmissionSchema = assistantRequestSchema.extend({
  viewerId: z.string().min(1).max(128),
});

export const reportMetricSchema = z.enum(['income', 'expense', 'net', 'summary', 'top_category']);
export const assistantReportPresetSchema = z.enum(['today', ...periodPresetSchema.options]);
export const accountTopicSchema = z.enum([
  'profile',
  'preferences',
  'wallets',
  'categories',
  'recent_transactions',
]);
export const conversationTopicSchema = z.enum(['identity', 'capabilities', 'greeting', 'thanks']);
export const assistantKindSchema = z.enum([
  'conversation',
  'general',
  'account',
  'guide',
  'balance',
  'report',
  'restricted',
  'clarify',
  'unsupported',
]);

const optionalText = z.string().trim().min(1).max(100).nullish();

export const assistantIntentSchema = z
  .strictObject({
    kind: assistantKindSchema,
    topic: optionalText,
    topics: z.array(z.string().trim().min(1).max(100)).min(1).max(4).nullish(),
    answer: z.string().trim().min(1).max(1200).nullish(),
    wallet: optionalText,
    month: z
      .string()
      .refine((month) => parseMonthRange(month) !== null)
      .nullish(),
    metric: reportMetricSchema.nullish(),
    preset: assistantReportPresetSchema.nullish(),
    from: optionalText,
    to: optionalText,
    limit: z.number().int().min(1).max(10).nullish(),
  })
  .refine(({ kind, topic, topics, answer, wallet, month, metric, preset, from, to, limit }) => {
    const transactionList = kind === 'account' && topic === 'recent_transactions';
    if (answer != null && kind !== 'general') return false;
    if (topics != null && kind !== 'guide') return false;
    if (!transactionList && (month != null || limit != null)) return false;
    if (kind === 'report') return !topic && (preset === 'custom' || (!from && !to));
    if (metric || preset || from || to) return false;
    if (kind === 'balance') return !topic;
    if (wallet && !transactionList) return false;
    if (kind === 'account') return accountTopicSchema.safeParse(topic).success;
    if (kind === 'conversation') return conversationTopicSchema.safeParse(topic).success;
    if (kind === 'guide') return Boolean(topic) !== Boolean(topics);
    if (kind === 'general') return !topic && Boolean(answer);
    return !topic;
  });

export type AssistantIntent = z.infer<typeof assistantIntentSchema>;
