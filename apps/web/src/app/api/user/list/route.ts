import { json } from '@/server/http';
import { User } from '@/server/models';
import { authenticated, requireAdmin } from '@/server/session';

export const GET = authenticated(async user => {
  requireAdmin(user);
  return json(await User.find({}).select('-__v -googleId').sort({ createdAt: -1 }));
});
