'use client';

import { memo, useEffect, useRef } from 'react';
import { ChevronDown, Settings2 } from 'lucide-react';

export const ReaderSidebarAccount = memo(function ReaderSidebarAccount({
  email,
  local,
  setMobileNav,
  onOpenPreferences,
}: {
  email: string;
  local: boolean;
  setMobileNav(value: boolean): void;
  onOpenPreferences(): void;
}) {
  const accountMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (accountMenu.current && !accountMenu.current.contains(event.target as Node))
        accountMenu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  return (
    <div className="account">
      <details
        className="account-dropdown"
        ref={accountMenu}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && accountMenu.current?.open) {
            accountMenu.current.open = false;
            accountMenu.current.querySelector('summary')?.focus();
          }
        }}
      >
        <summary className="account-trigger" aria-label={`Account menu for ${email}`}>
          <span className="avatar" aria-hidden="true">
            {email.slice(0, 1).toUpperCase()}
          </span>
          <span className="account-text">
            <strong>Your account</strong>
            <span>{formatEmailForDisplay(email)}</span>
          </span>
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        <div className="account-menu">
          <button
            type="button"
            onClick={() => {
              if (accountMenu.current) accountMenu.current.open = false;
              onOpenPreferences();
              setMobileNav(false);
            }}
          >
            <Settings2 size={17} aria-hidden="true" /> Preferences
          </button>
          {!local && (
            <form action="/auth/logout" method="post">
              <button type="submit">Sign out</button>
            </form>
          )}
        </div>
      </details>
    </div>
  );
});

function formatEmailForDisplay(email: string) {
  const separator = email.indexOf('@');
  if (separator === -1) return email;

  return (
    <>
      {email.slice(0, separator)}
      <wbr />@<wbr />
      {email.slice(separator + 1)}
    </>
  );
}
