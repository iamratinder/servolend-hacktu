import { json } from '@/server/http';
import { User } from '@/server/models';
import { authenticated, requireAdmin } from '@/server/session';

export const GET = authenticated(async user => {
  requireAdmin(user);
  const applications = await User.find({ 'loanApplication.status': { $exists: true } })
    .select('name email picture documents loanApplication kycStatus createdAt');
  return json(applications);
});
