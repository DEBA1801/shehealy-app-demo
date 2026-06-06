import type { ReactNode } from 'react';

import HealieShell from '@/src/features/healie/components/PatientShell';

export default function HealieLayout({ children }: { children: ReactNode }) {
  return (
    <HealieShell>{children}</HealieShell>
  );
}
