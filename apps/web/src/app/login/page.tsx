import { redirect } from 'next/navigation';
import { currentUser } from '@/server/session';
import Login from '@/views/Login';

export default async function LoginPage() {
  if (await currentUser()) redirect('/user');

  return <Login />;
}
