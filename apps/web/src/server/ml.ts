import { z } from 'zod';
import { HttpError, json, readJson } from '@/server/http';
import { authenticated } from '@/server/session';

const requests = new Map<string, { count: number; expires: number }>();
let nextCleanup = 0;

// As with the old in-memory limiter, counters are per warm function instance.
function limitAnalysis(id: string) {
  const now = Date.now();
  if (now >= nextCleanup) {
    for (const [key, entry] of requests) if (entry.expires <= now) requests.delete(key);
    nextCleanup = now + 60_000;
  }
  const entry = requests.get(id);
  if (!entry || entry.expires <= now) {
    requests.set(id, { count: 1, expires: now + 60_000 });
  } else if (entry.count >= 5) {
    throw new HttpError(429, 'Too many analysis requests. Try again in a minute.');
  } else {
    entry.count++;
  }
}

const probability = z.number().min(0).max(1);
const prediction = z.object({ prob_eligible: probability, prob_not_eligible: probability });
const analysis = z.object({ message: z.string(), source: z.literal('calculator') });

// ML_URL is injected at runtime by the private Vercel service binding.
// It can have a path prefix, so resolve relative paths without a leading slash.
function serviceRequest(path: string, payload?: unknown) {
  const base = process.env.ML_URL;
  const token = process.env.ML_SERVICE_TOKEN;
  if (!base || !URL.canParse(base) || !token) throw new HttpError(503, 'Service not configured');
  const url = new URL(path, base.endsWith('/') ? base : `${base}/`);
  return fetch(url, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  });
}

export async function checkModel() {
  try {
    const response = await serviceRequest('health');
    if (response.ok) {
      const result = await response.json();
      if (result.status === 'ready' && result.features === 16) return 'ready';
    }
  } catch {
    // Avoid logging internal network URLs or auth headers.
  }
  throw new HttpError(503, 'Model unavailable');
}

export function proxyML(operation: 'predict' | 'analyse') {
  return authenticated(async (user, request) => {
    const analysing = operation === 'analyse';
    if (analysing) limitAnalysis(String(user._id));
    const payload = z.record(z.string(), z.unknown()).parse(await readJson(request));
    if (payload.loan_intent === 'DEBTCONSOLATION') payload.loan_intent = 'DEBTCONSOLIDATION';
    try {
      const response = await serviceRequest(`api/ml/${operation}`, payload);
      if (response.status === 422) return json({ error: 'Invalid input' }, 422);
      if (response.status === 503) return json({ error: 'Service unavailable' }, 503);
      if (response.ok) {
        const result = (analysing ? analysis : prediction).safeParse(await response.json());
        if (result.success) return json(result.data);
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      // Never expose upstream errors or credentials to the browser.
    }
    throw new HttpError(502, 'ML service unavailable');
  });
}
