'use client';

import { useSearchParams } from 'next/navigation';

export function WelcomeError() {
  const searchParams = useSearchParams();
  if (!searchParams.has('error')) return null;

  return (
    <p className="error">
      Sign-in couldn’t be completed. Check your Google configuration and try again.
    </p>
  );
}
