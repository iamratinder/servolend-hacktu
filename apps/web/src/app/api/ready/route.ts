import { connectDB } from '@/server/db';
import { json, route } from '@/server/http';
import { checkModel } from '@/server/ml';

export const GET = route(async () => {
  await connectDB();
  const ml = await checkModel();
  return json({ status: 'ready', ml, revision: process.env.DEPLOY_REVISION || 'local' });
});
