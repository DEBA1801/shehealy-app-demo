import type { ReactNode } from 'react';

import DoctorShell from '@/src/features/doctor/components/DoctorShell';

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <DoctorShell>{children}</DoctorShell>
  );
}
