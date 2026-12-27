import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/server/session';
import UserLayout from '@/components/layout/Layout';

export default async function ProtectedUserLayout({ children }: { children: ReactNode }) {
  if (!(await currentUser())) redirect('/login');

  return <UserLayout>{children}</UserLayout>;
}
