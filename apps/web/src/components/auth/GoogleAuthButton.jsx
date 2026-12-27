'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { loginWithGoogle } from '@/services/auth';

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function GoogleAuthButton({ adminOnly = false }) {
  const { setUser } = useAuth();
  const button = useRef(null);
  const observer = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => () => observer.current?.disconnect(), []);

  async function handleCredentialResponse({ credential }) {
    if (!button.current) return;
    setIsLoading(true);
    setError(null);
    try {
      const account = await loginWithGoogle(credential);
      if (!account) throw new Error('Missing account');
      setUser(account);
      if (adminOnly && account.role !== 'ADMIN') {
        setError('This Google account does not have administrator access. Try another account.');
        return;
      }
      // Request a fresh server layout with the newly issued session cookie.
      window.location.replace(adminOnly ? '/admin/dashboard' : '/user');
    } catch {
      setError('Failed to sign in with Google. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  function renderButton() {
    if (!button.current) return;
    try {
      const identity = window.google.accounts.id;
      identity.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        auto_select: false,
        itp_support: true,
      });
      // GIS renders a fixed-width iframe. Recreate it if the viewport changes.
      observer.current?.disconnect();
      let previousWidth = 0;
      observer.current = new ResizeObserver(([entry]) => {
        const width = Math.min(400, Math.floor(entry.contentRect.width));
        if (!button.current || !width || width === previousWidth) return;
        previousWidth = width;
        button.current.replaceChildren();
        identity.renderButton(button.current, {
          theme: 'outline',
          size: 'large',
          width,
          text: 'continue_with',
        });
      });
      observer.current.observe(button.current);
    } catch {
      setError('Failed to initialize Google Sign-In.');
    }
  }

  if (!clientId) {
    return <p role="alert" className="text-center text-sm text-red-600">Google Sign-In is not configured.</p>;
  }

  return (
    <div className="space-y-4" aria-busy={isLoading}>
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={renderButton}
        onError={() => setError('Failed to load Google Sign-In. Please refresh the page.')}
      />
      <div ref={button} inert={isLoading} className="w-full h-10 flex items-center justify-center" />
      {error && <p role="alert" className="text-sm text-red-600 text-center">{error}</p>}
      {isLoading && (
        <div role="status" className="mx-auto animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600">
          <span className="sr-only">Signing in</span>
        </div>
      )}
    </div>
  );
}
