'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ADMIN_LOGIN_PATH } from '@/src/shared/lib/authRouting';
import { performGlobalSignOut } from '@/src/shared/lib/clientSignOut';

type AdminSignOutButtonProps = {
  className?: string;
};

export default function AdminSignOutButton({
  className,
}: AdminSignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    setPending(true);

    try {
      await performGlobalSignOut();
    } finally {
      router.replace(ADMIN_LOGIN_PATH);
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
      {pending ? 'Logging out...' : 'Log out'}
    </button>
  );
}
