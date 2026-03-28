import type { ReactNode } from 'react';

import DoctorPortalHeader from '@/src/components/DoctorPortalHeader';

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <DoctorPortalHeader />
      {children}
    </>
  );
}
