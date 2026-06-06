import type { ReactNode } from 'react';

import PatientShell from '@/src/features/healie/components/PatientShell';

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <PatientShell>{children}</PatientShell>
  );
}
