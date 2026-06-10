import type { ReactNode } from 'react';

import HealerShell from '@/src/features/healer/components/HealerShell';

export default function HealerLayout({ children }: { children: ReactNode }) {
  return (
    <HealerShell>{children}</HealerShell>
  );
}
