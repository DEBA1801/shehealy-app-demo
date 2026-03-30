'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { performGlobalSignOut } from '@/src/shared/lib/clientSignOut';

type GlobalSignOutButtonProps = {
  className: string;
  redirectTo: string;
  idleLabel?: string;
  pendingLabel?: string;
};

export default function GlobalSignOutButton({
  className,
  redirectTo,
  idleLabel = 'Log out',
  pendingLabel = 'Logging out...',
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
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}
