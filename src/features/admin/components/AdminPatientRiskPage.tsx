'use client';

import Link from 'next/link';
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { adminFetchJson } from '@/src/features/admin/lib/adminFetch';
import {
  formatAdminCasePriority,
  formatAdminCaseStatus,
  getAdminPatientSearchHaystack,
  matchesAdminPatientRiskView,
  normalizeAdminPatientRiskView,
  type AdminPatientRiskItem,
  type AdminPatientRiskView,
} from '@/src/features/admin/lib/adminDoctors';

type AdminPatientRiskResponse =
  | { items: AdminPatientRiskItem[]; admin_user_id: string }
  | { error: string };

type PatientRiskViewCounts = Record<AdminPatientRiskView, number>;

const FILTER_OPTIONS: Array<{ value: AdminPatientRiskView; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'owned_by_me', label: 'Owned by me' },
  { value: 'unowned', label: 'Unowned' },
];

const EMPTY_VIEW_COUNTS: PatientRiskViewCounts = {
  all: 0,
  urgent: 0,
  high: 0,
  open: 0,
  resolved: 0,
  owned_by_me: 0,
  unowned: 0,
};

const PatientRiskCard = memo(function PatientRiskCard({
  item,
  isUpdating,
  onUpdateCase,
}: {
  item: AdminPatientRiskItem;
  isUpdating: boolean;
  onUpdateCase: (patientUserId: string, body: Record<string, unknown>) => Promise<void>;
}) {
  return (
    <article className={`${styles.doctorCard} ${styles.doctorCardAttention}`}>
      <div className={styles.doctorHeader}>
        <div>
          <div className={styles.badgeRow}>
            <span className={styles.badgeDanger}>{formatAdminCasePriority(item.priority)}</span>
            {item.case_record ? (
              <span className={styles.badgeMuted}>
                {formatAdminCaseStatus(item.case_record.status)}
              </span>
            ) : null}
            <span className={styles.badgeMuted}>
              {item.case_record?.assigned_admin_name
                ? `Owned by ${item.case_record.assigned_admin_name}`
                : 'Unowned'}
            </span>
          </div>
          <h3 className={styles.doctorName}>{item.patient_name}</h3>
          <p className={styles.doctorMeta}>
            {item.patient_email ?? 'No email on file'}{' '}
            {item.care_status ? `• ${item.care_status.replace(/_/g, ' ')}` : ''}
          </p>
        </div>
        <div className={styles.actionRow}>
          <Link className={styles.ghostButton} href={`/admin/patients/${item.patient_user_id}`}>
            Open detail
          </Link>
        </div>
      </div>

      <div className={styles.detailList}>
        {item.risk_reasons.map((reason) => (
          <p key={reason} className={styles.helperText}>
            {reason}
          </p>
        ))}
      </div>

      <div className={styles.detailsGrid}>
        <div className={styles.detailCard}>
          <p className={styles.detailTerm}>Severity</p>
          <p className={styles.detailValue}>{item.latest_chat_severity ?? 'No recent chat'}</p>
        </div>
        <div className={styles.detailCard}>
          <p className={styles.detailTerm}>Overdue follow-ups</p>
          <p className={styles.detailValue}>{item.due_follow_up_count}</p>
        </div>
        <div className={styles.detailCard}>
          <p className={styles.detailTerm}>No-shows</p>
          <p className={styles.detailValue}>{item.no_show_appointments_count}</p>
        </div>
      </div>

      <div className={styles.actionRow}>
        <button
          className={styles.ghostButton}
          type="button"
          disabled={isUpdating}
          onClick={() =>
            void onUpdateCase(item.patient_user_id, {
              status: 'in_progress',
              acknowledge: true,
            })
          }
        >
          {isUpdating ? 'Saving...' : 'Mark in progress'}
        </button>
        <button
          className={styles.ghostButton}
          type="button"
          disabled={isUpdating}
          onClick={() =>
            void onUpdateCase(item.patient_user_id, {
              status: 'resolved',
            })
          }
        >
          {isUpdating ? 'Saving...' : 'Resolve case'}
        </button>
      </div>
    </article>
  );
});

export default function AdminPatientRiskPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<AdminPatientRiskItem[]>([]);
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AdminPatientRiskView>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingCaseIds, setUpdatingCaseIds] = useState<Record<string, boolean>>({});
  const [isFilterPending, startFilterTransition] = useTransition();
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const queue = await adminFetchJson<AdminPatientRiskResponse>('/api/admin/patients/risk', {
          nextPath: '/admin/patients',
          method: 'GET',
        });

        if (!active) {
          return;
        }

        if (!('items' in queue)) {
          throw new Error(queue.error);
        }

        setItems(queue.items);
        setAdminUserId(queue.admin_user_id);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading the patient risk queue.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  const indexedItems = useMemo(
    () =>
      items.map((item) => ({
        item,
        searchHaystack: getAdminPatientSearchHaystack(item),
      })),
    [items]
  );

  const viewCounts = useMemo(() => {
    const nextCounts: PatientRiskViewCounts = {
      ...EMPTY_VIEW_COUNTS,
      all: items.length,
    };

    for (const item of items) {
      if (item.priority === 'urgent') {
        nextCounts.urgent += 1;
      }

      if (item.priority === 'high' || item.priority === 'urgent') {
        nextCounts.high += 1;
      }

      if (item.case_record?.status === 'resolved') {
        nextCounts.resolved += 1;
      } else {
        nextCounts.open += 1;
      }

      if (!item.case_record?.assigned_admin_user_id) {
        nextCounts.unowned += 1;
      } else if (
        adminUserId &&
        item.case_record.assigned_admin_user_id === adminUserId
      ) {
        nextCounts.owned_by_me += 1;
      }
    }

    return nextCounts;
  }, [adminUserId, items]);

  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
  const filteredItems = useMemo(
    () => {
      const nextItems: AdminPatientRiskItem[] = [];

      for (const { item, searchHaystack } of indexedItems) {
        if (!matchesAdminPatientRiskView(item, activeView, adminUserId)) {
          continue;
        }

        if (normalizedQuery && !searchHaystack.includes(normalizedQuery)) {
          continue;
        }

        nextItems.push(item);
      }

      return nextItems;
    },
    [activeView, adminUserId, indexedItems, normalizedQuery]
  );

  const updateCase = useCallback(async function updateCase(
    patientUserId: string,
    body: Record<string, unknown>
  ) {
    setUpdatingCaseIds((current) => ({ ...current, [patientUserId]: true }));
    setError(null);

    try {
      const response = await adminFetchJson<{ case_record: AdminPatientRiskItem['case_record'] }>(
        `/api/admin/patients/${patientUserId}/case`,
        {
          nextPath: '/admin/patients',
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      );

      setItems((current) =>
        current.map((item) =>
          item.patient_user_id === patientUserId
            ? {
                ...item,
                case_record: response.case_record,
              }
            : item
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating the case.'
      );
    } finally {
      setUpdatingCaseIds((current) => {
        const nextState = { ...current };
        delete nextState[patientUserId];
        return nextState;
      });
    }
  }, []);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroRow}>
            <div>
              <p className={styles.eyebrow}>Patient risk queue</p>
              <h1 className={styles.title}>Monitor patient risk</h1>
              <p className={styles.body}>
                Surface escalations, overdue reviews, no-shows, and follow-up debt early.
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading patient risk queue</h2>
            <p className={styles.sectionBody}>Gathering escalations and case assignments.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <p className={styles.noticeTitle}>Admin issue</p>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <section className={styles.panel}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.sectionEyebrow}>Queue filters</p>
                  <h2 className={styles.sectionTitle}>Filter the queue</h2>
                </div>
                <p className={styles.resultsMeta}>
                  Showing {filteredItems.length} of {items.length} patients
                  {isFilterPending ? ' - updating view...' : '.'}
                </p>
              </div>

              <div className={styles.toolbar}>
                <div className={styles.searchCard}>
                  <div className={styles.tabRow}>
                    {FILTER_OPTIONS.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.tabButton} ${
                          activeView === value ? styles.tabButtonActive : ''
                        }`.trim()}
                        onClick={() =>
                          startFilterTransition(() =>
                            setActiveView(normalizeAdminPatientRiskView(value))
                          )
                        }
                      >
                        {label}
                        <span className={styles.tabCount}>{viewCounts[value]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.searchCard}>
                  <label className={styles.searchLabel} htmlFor="admin-patient-search">
                    Search the queue
                  </label>
                  <input
                    id="admin-patient-search"
                    className={styles.searchInput}
                    type="search"
                    placeholder="Search by patient, email, care status, or risk signal"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
              </div>
            </section>

            {filteredItems.length === 0 ? (
              <section className={styles.panel}>
                <div className={styles.emptyState}>
                  <p className={styles.noticeTitle}>No patients matched this view</p>
                  <p className={styles.helperText}>
                    Try a different filter or clear your search to see more of the queue.
                  </p>
                </div>
              </section>
            ) : (
              <section className={styles.panel}>
                <div className={styles.list}>
                  {filteredItems.map((item) => (
                    <PatientRiskCard
                      key={item.patient_user_id}
                      item={item}
                      isUpdating={Boolean(updatingCaseIds[item.patient_user_id])}
                      onUpdateCase={updateCase}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
