import mongoose from 'mongoose';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      if (error instanceof z.ZodError) {
        const errors = Object.fromEntries(error.issues.map(issue => [issue.path[0], issue.message]));
        return json({ error: 'Invalid input', errors }, 400);
      }
      if (error instanceof mongoose.Error.ValidationError) return json({ error: 'Invalid input' }, 400);
      if (error instanceof mongoose.Error.VersionError) {
        return json({ error: 'Account changed. Please retry.' }, 409);
      }
      console.error('Request failed:', error instanceof Error ? error.name : 'Unknown error');
      return json({ error: 'Request failed' }, 500);
    }
  };
}

export async function readJson(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new HttpError(400, 'JSON body required');
  }
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}
