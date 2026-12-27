import { json, readJson } from '@/server/http';
import { DocumentFile } from '@/server/models';
import { authenticated, sessionCookie } from '@/server/session';
import { profile } from '@/server/validation';

export const GET = authenticated(user => json(user));

export const PUT = authenticated(async (user, request) => {
  Object.assign(user, profile.parse(await readJson(request)));
  // All fields required for completion are present in a validated update.
  user.profileStatus = 'complete';
  await user.save();
  return json(user);
});

export const DELETE = authenticated(async user => {
  await DocumentFile.deleteMany({ owner: user._id });
  await user.deleteOne();
  return sessionCookie(json({ message: 'Profile deleted successfully' }));
});
