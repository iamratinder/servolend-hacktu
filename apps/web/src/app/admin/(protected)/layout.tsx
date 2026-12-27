import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/server/session';
import AdminLayout from '@/components/admin/AdminLayout';

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const account = await currentUser();
  if (account?.role !== 'ADMIN') redirect('/admin/login');

  return <AdminLayout>{children}</AdminLayout>;
}
