'use client';

import { useState } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import {
  formatAdminDateTime,
  type AdminNoteRecord,
} from '@/src/features/admin/lib/adminDoctors';

type AdminNotesPanelProps = {
  title?: string;
  notes: AdminNoteRecord[];
  submitLabel?: string;
  onSubmit: (noteText: string) => Promise<void>;
};

export default function AdminNotesPanel({
  title = 'Internal notes',
  notes,
  submitLabel = 'Add note',
  onSubmit,
}: AdminNotesPanelProps) {
  const [noteText, setNoteText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = noteText.trim();

    if (!trimmed) {
      setError('Add a note before saving.');
      return;
    }

    setPending(true);
    setError(null);

    try {
      await onSubmit(trimmed);
      setNoteText('');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while saving the note.'
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.sectionEyebrow}>Collaboration</p>
          <h2 className={styles.sectionTitle}>{title}</h2>
          <p className={styles.sectionBody}>Keep handoff context visible to the team.</p>
        </div>
      </div>

      <form className={styles.formStack} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>New note</span>
          <textarea
            className={styles.textArea}
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="Add context or next steps."
            rows={4}
          />
        </label>
        <div className={styles.actionRow}>
          <button className={styles.primaryButton} type="submit" disabled={pending}>
            {pending ? 'Saving...' : submitLabel}
          </button>
        </div>
      </form>

      {error ? (
        <div className={styles.statusNotice}>
          <p className={styles.noticeTitle}>Note issue</p>
          <p className={styles.helperText}>{error}</p>
        </div>
      ) : null}

      {notes.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.noticeTitle}>No notes yet</p>
          <p className={styles.helperText}>
            Notes added here will help the team keep context on this record.
          </p>
        </div>
      ) : (
        <div className={styles.timelineList}>
          {notes.map((note) => (
            <article key={note.id} className={styles.timelineItem}>
              <div className={styles.timelineHeader}>
                <div>
                  <h3 className={styles.timelineTitle}>
                    {note.author.full_name ?? note.author.email ?? 'Admin'}
                  </h3>
                  <p className={styles.timelineMeta}>
                    {formatAdminDateTime(note.created_at)}
                  </p>
                </div>
              </div>
              <p className={styles.timelineBody}>{note.note_text}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
