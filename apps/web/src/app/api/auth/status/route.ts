import { json } from '@/server/http';
import { account, authenticated } from '@/server/session';

export const GET = authenticated(user => json({ user: account(user) }));
