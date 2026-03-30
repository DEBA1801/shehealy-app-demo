import type { ReactNode } from 'react';

import DoctorPortalHeader from '@/src/features/doctor/components/DoctorPortalHeader';

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <DoctorPortalHeader />
      {children}
    </>
  );
}
