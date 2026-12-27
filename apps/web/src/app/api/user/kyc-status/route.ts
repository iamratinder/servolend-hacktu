import { z } from 'zod';
import { json, readJson } from '@/server/http';
import { kycStatuses } from '@/server/models';
import { authenticated, requireAdmin, reviewTarget } from '@/server/session';

const input = z.object({ userId: z.string(), status: z.enum(kycStatuses) });

export const PUT = authenticated(async (admin, request) => {
  requireAdmin(admin);
  const { userId, status } = input.parse(await readJson(request));
  const user = await reviewTarget(admin, userId);
  user.kycStatus = status;
  await user.save();
  return json(user);
});
