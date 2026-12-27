import { notFound, redirect } from 'next/navigation';

export default async function FallbackPage({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path[0] === 'api' || path[0] === 'health') notFound();

  redirect('/');
}
