import type { ReactNode } from 'react';

import PatientPortalHeader from '@/src/features/patient/components/PatientPortalHeader';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PatientPortalHeader />
      {children}
    </>
  );
}
