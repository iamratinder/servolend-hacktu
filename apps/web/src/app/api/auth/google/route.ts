import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { connectDB } from '@/server/db';
import { HttpError, json, readJson, route } from '@/server/http';
import { User } from '@/server/models';
import { account, sessionCookie } from '@/server/session';

const google = new OAuth2Client();
const input = z.object({ credential: z.string().min(1) });

export const POST = route(async (request: Request) => {
  const body = input.safeParse(await readJson(request));
  if (!body.success) throw new HttpError(400, 'Google credential is required');
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience || !process.env.JWT_SECRET) throw new HttpError(503, 'Authentication not configured');

  let payload;
  try {
    const ticket = await google.verifyIdToken({ idToken: body.data.credential, audience });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Invalid credential');
  }
  if (!payload?.sub || !payload.email) throw new HttpError(401, 'Invalid credential');
  if (payload.email_verified !== true) throw new HttpError(400, 'Email not verified with Google');

  await connectDB();
  const { sub: googleId, email, name, picture } = payload;
  const user = await User.findOneAndUpdate(
    { googleId },
    { $setOnInsert: { googleId, email, name: name || email, picture, profileStatus: 'pending', role: 'USER' } },
    { new: true, upsert: true, runValidators: true },
  );
  return sessionCookie(json({ user: account(user) }), user);
});
