import { HttpError, json, readJson } from '@/server/http';
import { authenticated } from '@/server/session';
import { loan } from '@/server/validation';

export const GET = authenticated(user => json(user.loanApplication ?? {}));

export const PUT = authenticated(async (user, request) => {
  const application = user.loanApplication;
  if (application?.status === 'approved' || application?.status === 'rejected') {
    throw new HttpError(403, 'A reviewed application cannot be changed');
  }
  const update = loan.parse(await readJson(request));
  for (const [field, value] of Object.entries(update)) {
    if (value !== undefined) user.set(`loanApplication.${field}`, value);
  }
  user.set('loanApplication.lastUpdated', new Date());
  await user.save();
  return json(user.loanApplication);
});
