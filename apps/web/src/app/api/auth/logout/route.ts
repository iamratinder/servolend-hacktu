import { json } from '@/server/http';
import { sessionCookie } from '@/server/session';

export function POST() {
  return sessionCookie(json({ message: 'Logged out successfully' }));
}
