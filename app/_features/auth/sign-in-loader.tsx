'use client';

import dynamic from 'next/dynamic';

const SignIn = dynamic(() => import('../../sign-in'));

export function SignInLoader() {
  return <SignIn />;
}
