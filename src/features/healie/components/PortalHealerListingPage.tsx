import { listHealers } from '@/src/shared/lib/healers';
import PortalHealerFilters from './PortalHealerFilters';
import styles from './PortalHealerListingPage.module.css';

export default async function PortalHealerListingPage() {
  const healers = await listHealers();

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        {/* Filters + Grid (client component) */}
        <PortalHealerFilters healers={healers} />
      </div>
    </main>
  );
}
