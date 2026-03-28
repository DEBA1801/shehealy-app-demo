import type { ReactNode } from 'react';

import PatientPortalHeader from '@/src/components/PatientPortalHeader';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PatientPortalHeader />
      {children}
    </>
  );
}
