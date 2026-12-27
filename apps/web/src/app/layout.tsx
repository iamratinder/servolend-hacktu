import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.CLIENT_URL || 'https://servolend-ai.vercel.app'),
  title: 'ServoLend AI',
  icons: { icon: '/favicon.png' },
  openGraph: { images: ['/hero_img.png'] },
  twitter: { images: ['/hero_img.png'] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
