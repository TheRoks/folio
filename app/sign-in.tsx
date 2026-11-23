'use client';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

export default function SignIn() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signIn() {
    setError('');
    setBusy(true);
    try {
      const { createAuthClient } = await import('better-auth/react');
      const auth = createAuthClient();
      const result = await auth.signIn.social({ provider: 'google', callbackURL: '/reader' });
      if (result.error) throw new Error(result.error.message || 'Sign-in failed.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.');
      setBusy(false);
    }
  }
  return (
    <>
      <button className="primary" disabled={busy} onClick={signIn}>
        {busy ? 'Connecting…' : 'Continue with Google'} <ArrowUpRight size={17} />
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
