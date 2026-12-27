import { redirect } from 'next/navigation';
import { currentUser } from '@/server/session';
import AdminLogin from '@/views/AdminLogin';

export default async function AdminLoginPage() {
  const account = await currentUser();
  if (account?.role === 'ADMIN') redirect('/admin/dashboard');

  return <AdminLogin />;
}
