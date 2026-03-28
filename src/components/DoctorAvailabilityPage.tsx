'use client';

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/components/DoctorPortalPage.module.css';
import type { DoctorAvailabilitySlot } from '@/src/lib/doctorPortal';

type DoctorAvailabilityResponse =
  | { slots: DoctorAvailabilitySlot[] }
  | { slot: DoctorAvailabilitySlot }
  | { error: string };

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function DoctorAvailabilityPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slots, setSlots] = useState<DoctorAvailabilitySlot[]>([]);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [mode, setMode] = useState<'video' | 'voice' | 'chat' | 'in_person'>('video');
  const [locationLabel, setLocationLabel] = useState('Online');
  const [meetingProvider, setMeetingProvider] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSlots() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = '/doctor/auth?next=/doctor/availability';
          return;
        }

        const response = await fetch('/api/doctor/availability', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as DoctorAvailabilityResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !('slots' in data)) {
          throw new Error('error' in data ? data.error : 'Failed to load availability.');
        }

        setSlots(data.slots);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading availability.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSlots();

    return () => {
      active = false;
    };
  }, []);

  async function createSlot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/doctor/auth?next=/doctor/availability';
        return;
      }

      const response = await fetch('/api/doctor/availability', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          starts_at: startsAt,
          ends_at: endsAt,
          mode,
          location_label: locationLabel,
          meeting_provider: meetingProvider,
        }),
      });

      const data = (await response.json()) as DoctorAvailabilityResponse;

      if (!response.ok || !('slot' in data)) {
        throw new Error('error' in data ? data.error : 'Failed to create slot.');
      }

      setSlots((current) => [...current, data.slot].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
      setStartsAt('');
      setEndsAt('');
      setMeetingProvider('');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving the slot.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateSlotStatus(slotId: string, status: 'available' | 'blocked' | 'cancelled') {
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/doctor/auth?next=/doctor/availability';
        return;
      }

      const response = await fetch(`/api/doctor/availability/${slotId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ status }),
      });

      const data = (await response.json()) as DoctorAvailabilityResponse;

      if (!response.ok || !('slot' in data)) {
        throw new Error('error' in data ? data.error : 'Failed to update slot.');
      }

      setSlots((current) => current.map((entry) => (entry.id === slotId ? data.slot : entry)));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the slot.'
      );
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Availability</p>
            <h1 className={styles.title}>Manage consultation slots</h1>
            <p className={styles.body}>
              Add future slots, block times that are no longer available, and keep
              your patient-facing listing accurate.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading availability</h2>
            <p className={styles.sectionBody}>Pulling together your consultation slots.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Availability issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.kicker}>Create slot</p>
              <h2 className={styles.sectionTitle}>Add availability</h2>
            </div>
          </div>

          <form className={styles.formGrid} onSubmit={createSlot}>
            <input className={styles.input} type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
            <input className={styles.input} type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
            <select className={styles.input} value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}>
              <option value="video">Video</option>
              <option value="voice">Voice</option>
              <option value="chat">Chat</option>
              <option value="in_person">In person</option>
            </select>
            <input className={styles.input} value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} placeholder="Online" />
            <input className={styles.input} value={meetingProvider} onChange={(event) => setMeetingProvider(event.target.value)} placeholder="google_meet" />
            <button className={styles.primaryButton} type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Add slot'}
            </button>
          </form>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <p className={styles.kicker}>Existing slots</p>
              <h2 className={styles.sectionTitle}>Current availability</h2>
            </div>
          </div>

          <div className={styles.stack}>
            {slots.length > 0 ? (
              slots.map((slot) => (
                <article key={slot.id} className={styles.itemCard}>
                  <div className={styles.itemTop}>
                    <div>
                      <h3 className={styles.itemTitle}>{formatDateTime(slot.starts_at)}</h3>
                      <p className={styles.itemMeta}>
                        Ends {formatDateTime(slot.ends_at)} • {slot.mode} • {slot.status}
                      </p>
                    </div>
                  </div>
                  <div className={styles.inlineActions}>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateSlotStatus(slot.id, 'available')}>
                      Mark available
                    </button>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateSlotStatus(slot.id, 'blocked')}>
                      Block
                    </button>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateSlotStatus(slot.id, 'cancelled')}>
                      Cancel
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <article className={styles.itemCard}>
                <p className={styles.itemTitle}>No availability slots yet</p>
                <p className={styles.itemBody}>
                  Add your first consultation slot above so patients can start booking.
                </p>
              </article>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
