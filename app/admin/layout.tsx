import type { ReactNode } from 'react';

import AdminPortalHeader from '@/src/features/admin/components/AdminPortalHeader';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdminPortalHeader />
      {children}
    </>
  );
}
