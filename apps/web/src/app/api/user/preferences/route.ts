import { json, readJson } from '@/server/http';
import { authenticated } from '@/server/session';
import { preferences } from '@/server/validation';

export const PUT = authenticated(async (user, request) => {
  Object.assign(user, preferences.parse(await readJson(request)));
  await user.save();
  return json(user);
});
