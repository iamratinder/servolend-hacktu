import { z } from 'zod';
import { channels, languages, loanIntents, ownershipTypes } from '@/server/models';

export const preferences = z.object({
  preferredLanguage: z.enum(languages).optional(),
  communicationPreferences: z.array(z.enum(channels)).optional(),
});

const numeric = z.union([z.number(), z.string().trim().min(1)]).pipe(z.coerce.number());

// These schemas are write allowlists. Never spread a client profile into Mongo.
export const profile = preferences.extend({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().regex(/^\+?[\d\s-]{10,}$/, 'Invalid phone number format'),
  address: z.string().trim().min(5),
  occupation: z.string().trim().min(2),
  employerName: z.string().trim().min(2),
  monthlyIncome: numeric.pipe(z.number().nonnegative()).transform(String),
  creditScore: z.union([z.string(), z.number()]).transform(String).optional(),
});

// Flutter uses compact labels; Mongo uses the underscored web labels.
export function normalizeIntent(value: unknown) {
  if (value === 'HOMEIMPROVEMENT') return 'HOME_IMPROVEMENT';
  if (value === 'DEBTCONSOLATION' || value === 'DEBTCONSOLIDATION') return 'DEBT_CONSOLIDATION';
  return value;
}

const optionalNumber = (min = 0, max = Number.MAX_SAFE_INTEGER) =>
  z.preprocess(value => value === '' ? undefined : value,
    numeric.pipe(z.number().min(min).max(max)).optional());

export const loan = z.object({
  age: optionalNumber(18, 100),
  income: optionalNumber(),
  ownership: z.enum(ownershipTypes).optional(),
  employment_len: optionalNumber(),
  loan_intent: z.preprocess(normalizeIntent, z.enum(loanIntents).optional()),
  loan_amnt: optionalNumber(),
  loan_int_rate: optionalNumber(0, 100),
  loan_percent_income: optionalNumber(),
  cred_hist_len: optionalNumber(),
  status: z.enum(['draft', 'submitted']).optional(),
  eligibilityScore: optionalNumber(0, 100),
});
