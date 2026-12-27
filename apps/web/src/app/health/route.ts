import { json } from '@/server/http';

export function GET() {
  return json({ status: 'ok', timestamp: new Date().toISOString() });
}
