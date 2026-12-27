import { json } from '@/server/http';

function notFound() {
  return json({ error: 'Route not found' }, 404);
}

export {
  notFound as GET,
  notFound as POST,
  notFound as PUT,
  notFound as PATCH,
  notFound as DELETE,
  notFound as OPTIONS,
};
