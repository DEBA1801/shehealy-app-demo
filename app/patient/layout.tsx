import type { ReactNode } from 'react';

import PatientShell from '@/src/features/patient/components/PatientShell';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <PatientShell>{children}</PatientShell>
  );
}
