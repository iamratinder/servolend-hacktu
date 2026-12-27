import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { connectDB } from '@/server/db';
import { HttpError, route } from '@/server/http';
import { User, type UserDocument } from '@/server/models';

const lifetime = 7 * 24 * 60 * 60;
export const objectId = /^[a-f\d]{24}$/i;

export function account(user: UserDocument) {
  const { name, email, picture, profileStatus, role } = user;
  return { id: String(user._id), name, email, picture, profileStatus, role: role ?? 'USER' };
}

export function sessionCookie(response: Response, user?: UserDocument) {
  const secure = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
  let value = '';
  if (user) {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new HttpError(503, 'Authentication not configured');
    value = jwt.sign({ userId: String(user._id) }, secret, { algorithm: 'HS256', expiresIn: lifetime });
  }
  response.headers.set('Set-Cookie',
    `token=${value}; Path=/; Max-Age=${user ? lifetime : 0}; HttpOnly;${secure ? ' Secure;' : ''} SameSite=Lax`);
  return response;
}

async function resolveUser(token?: string) {
  if (!token) return null;
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new HttpError(503, 'Authentication not configured');
  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  if (typeof payload !== 'object' || typeof payload.userId !== 'string' || !objectId.test(payload.userId)) {
    return null;
  }
  await connectDB();
  // Always authorize against Mongo, not a stale role in a session or request.
  return User.findById(payload.userId);
}

export async function currentUser() {
  const user = await resolveUser((await cookies()).get('token')?.value);
  return user ? account(user) : null;
}

export function requireAdmin(user: UserDocument) {
  if (user.role !== 'ADMIN') throw new HttpError(403, 'Access denied. Admin privileges required.');
}

export function authenticated<Args extends unknown[]>(
  handler: (user: UserDocument, request: Request, ...args: Args) => Response | Promise<Response>,
) {
  return route(async (request: Request, ...args: Args) => {
    const token = request.headers.get('cookie')?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
    const user = await resolveUser(token);
    if (!user) throw new HttpError(401, 'Not authenticated');
    return handler(user, request, ...args);
  });
}

export async function reviewTarget(admin: UserDocument, userId: string) {
  requireAdmin(admin);
  if (!objectId.test(userId)) throw new HttpError(400, 'Invalid user ID');
  if (String(admin._id) === userId.toLowerCase()) throw new HttpError(403, 'Cannot review your own account');
  const target = await User.findById(userId);
  if (!target) throw new HttpError(404, 'User not found');
  return target;
}
