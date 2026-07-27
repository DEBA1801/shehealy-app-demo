'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { performGlobalSignOut } from '@/src/shared/lib/clientSignOut';

import type { ReactNode, CSSProperties } from 'react';

type GlobalSignOutButtonProps = {
  className: string;
  redirectTo: string;
  idleLabel?: ReactNode;
  pendingLabel?: ReactNode;
  style?: CSSProperties;
};

export default function GlobalSignOutButton({
  className,
  redirectTo,
  idleLabel = 'Log out',
  pendingLabel = 'Logging out...',
  style,
}: GlobalSignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);

    try {
      await performGlobalSignOut();
    } finally {
      router.replace(redirectTo);
      router.refresh();
      setPending(false);
    }
  }

  return (
    <button
      className={className}
      type="button"
      onClick={() => void handleSignOut()}
      disabled={pending}
      style={style}
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}
