'use client';

import { useEffect, useState } from 'react';

import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import type { DonationRecord } from '@/src/shared/lib/donationsServer';

import styles from './AdminDonationsPage.module.css';

type PendingResponse = {
  donations: DonationRecord[];
};

export default function AdminDonationsPage() {
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function loadDonations() {
    setLoading(true);
    setError(null);

    try {
      const data = await adminFetchJson<PendingResponse>('/api/admin/donations', {
        nextPath: '/admin/donations',
      });
      setDonations(data.donations);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to load pending bank transfers.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDonations();
  }, []);

  async function resolveDonation(donation: DonationRecord, action: 'confirm' | 'reject') {
    const reference =
      action === 'confirm'
        ? window.prompt('Enter the bank transfer reference number:')
        : null;
    const reason =
      action === 'reject' ? window.prompt('Enter the rejection reason:') : null;

    if (action === 'confirm' && !reference?.trim()) {
      return;
    }

    if (action === 'reject' && !reason?.trim()) {
      return;
    }

    setPendingId(donation.id);
    setError(null);

    try {
      await adminFetchJson(`/api/admin/donations/${encodeURIComponent(donation.id)}`, {
        method: 'PATCH',
        nextPath: '/admin/donations',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reference, reason }),
      });
      setDonations((current) => current.filter((entry) => entry.id !== donation.id));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to resolve the bank transfer.',
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className={styles.page}>
      <header>
        <p className={styles.eyebrow}>Finance operations</p>
        <h1>Pending bank donations</h1>
        <p>Confirm funds only after matching the transfer in the bank statement.</p>
      </header>

      {error ? <p className={styles.error}>{error}</p> : null}
      {loading ? <p>Loading bank transfers...</p> : null}
      {!loading && donations.length === 0 ? (
        <section className={styles.empty}>No pending bank transfers.</section>
      ) : null}

      <div className={styles.list}>
        {donations.map((donation) => (
          <article className={styles.card} key={donation.id}>
            <div>
              <h2>{donation.name}</h2>
              <p>{donation.email}</p>
              <p className={styles.amount}>
                {new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: donation.currency,
                }).format(Number(donation.amount))}
              </p>
              <p>{new Date(donation.created_at).toLocaleString('en-IN')}</p>
            </div>
            <div className={styles.actions}>
              <button
                disabled={pendingId === donation.id}
                onClick={() => void resolveDonation(donation, 'confirm')}
                type="button"
              >
                Confirm received
              </button>
              <button
                className={styles.reject}
                disabled={pendingId === donation.id}
                onClick={() => void resolveDonation(donation, 'reject')}
                type="button"
              >
                Reject
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
