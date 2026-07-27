'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { HealerPortalLoadingState } from './HealerPortalStates.tsx';
import styles from './HealerPayoutsPage.module.css';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import type {
  HealerPayoutDetail,
  HealerPayoutListResponse,
  HealerPayoutListStatus,
  HealerPayoutStatus,
} from '../lib/healerPayments.ts';

type HealerPayoutsPageProps = {
  initialPayouts: HealerPayoutListResponse;
  initialSelectedPayout: HealerPayoutDetail | null;
};

const PAYOUTS_PER_PAGE = 5;

const STATUS_FILTERS: Array<{ id: HealerPayoutListStatus; label: string }> = [
  { id: 'all', label: 'All payouts' },
  { id: 'pending_transfer', label: 'Pending transfer' },
  { id: 'paid', label: 'Paid' },
  { id: 'cancelled', label: 'Cancelled' },
];

function formatMoney(amountSubunits: number, currency: string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Math.max(0, amountSubunits) / 100);
}

function formatDateTime(value: string | null): string {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function formatPeriod(from: string | null, to: string | null): string {
  if (!from && !to) {
    return 'Custom payout window';
  }

  const fromLabel = from
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(from))
    : 'Beginning';
  const toLabel = to
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(to))
    : 'Open-ended';

  return `${fromLabel} - ${toLabel}`;
}

function formatStatus(status: HealerPayoutStatus): string {
  switch (status) {
    case 'pending_transfer':
      return 'Pending transfer';
    case 'paid':
      return 'Paid';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

function getStatusClassName(status: HealerPayoutStatus): string {
  switch (status) {
    case 'paid':
      return styles.statusApproved;
    case 'cancelled':
      return styles.statusNeedsChanges;
    case 'pending_transfer':
    default:
      return styles.statusPending;
  }
}

export default function HealerPayoutsPage({
  initialPayouts,
  initialSelectedPayout,
}: HealerPayoutsPageProps) {
  const initialPayoutCache = initialSelectedPayout
    ? { [initialSelectedPayout.id]: initialSelectedPayout }
    : {};
  const [status, setStatus] = useState<HealerPayoutListStatus>(initialPayouts.status);
  const [page, setPage] = useState(initialPayouts.page);
  const [payouts, setPayouts] = useState<HealerPayoutListResponse>(initialPayouts);
  const [payoutsLoading, setPayoutsLoading] = useState(false);
  const [payoutsError, setPayoutsError] = useState<string | null>(null);
  const [payoutDetailsById, setPayoutDetailsById] =
    useState<Record<string, HealerPayoutDetail>>(initialPayoutCache);
  const [selectedPayoutId, setSelectedPayoutId] = useState<string | null>(
    initialSelectedPayout?.id ?? null
  );
  const [selectedPayout, setSelectedPayout] =
    useState<HealerPayoutDetail | null>(initialSelectedPayout);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(Boolean(initialSelectedPayout));
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const firstStatusLoad = useRef(true);

  function openPayoutDetail(payoutId: string) {
    const cachedPayout = payoutDetailsById[payoutId] ?? null;
    setSelectedPayoutId(payoutId);
    setDetailError(null);
    setDetailDrawerOpen(true);
    setSelectedPayout(cachedPayout);
    setDetailLoading(!cachedPayout);
  }

  useEffect(() => {
    if (firstStatusLoad.current) {
      firstStatusLoad.current = false;
      return;
    }

    let cancelled = false;
    setPayoutsLoading(true);
    setPayoutsError(null);

    clientAuthedFetchJson<HealerPayoutListResponse>(
      `/api/healer/payouts?status=${status}&page=${page}&limit=${PAYOUTS_PER_PAGE}`,
      {
        defaultErrorMessage: 'Unable to load payouts.',
      }
    )
      .then((response) => {
        if (cancelled) {
          return;
        }

        setPayouts(response);
        const nextSelectedPayoutId = response.items.some((item) => item.id === selectedPayoutId)
          ? selectedPayoutId
          : null;
        setSelectedPayoutId(nextSelectedPayoutId);

        if (!nextSelectedPayoutId || nextSelectedPayoutId !== selectedPayout?.id) {
          setSelectedPayout(null);
          setDetailDrawerOpen(false);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setPayoutsError(error instanceof Error ? error.message : 'Unable to load payouts.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPayoutsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, status]);

  useEffect(() => {
    if (!selectedPayoutId) {
      setSelectedPayout(null);
      setDetailError(null);
      return;
    }

    if (!detailDrawerOpen) {
      setDetailError(null);
      return;
    }

    if (selectedPayout?.id === selectedPayoutId) {
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);

    clientAuthedFetchJson<HealerPayoutDetail>(`/api/healer/payouts/${selectedPayoutId}`, {
      defaultErrorMessage: 'Unable to load payout details.',
    })
      .then((response) => {
        if (!cancelled) {
          setPayoutDetailsById((current) => ({
            ...current,
            [response.id]: response,
          }));
          setSelectedPayout(response);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setDetailError(
            error instanceof Error ? error.message : 'Unable to load payout details.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [detailDrawerOpen, selectedPayout?.id, selectedPayoutId]);

  useEffect(() => {
    if (!detailDrawerOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDetailDrawerOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailDrawerOpen]);

  const summary = payouts.summary;
  const receivedPayoutTotal = useMemo(
    () =>
      payouts.items
        .filter((payout) => payout.status === 'paid')
        .reduce((sum, payout) => sum + payout.healer_payout_subunits, 0),
    [payouts.items]
  );
  const pendingPayoutTotal = useMemo(
    () =>
      payouts.items
        .filter((payout) => payout.status === 'pending_transfer')
        .reduce((sum, payout) => sum + payout.healer_payout_subunits, 0),
    [payouts.items]
  );
  const coveredConsultationCount = useMemo(
    () => payouts.items.reduce((sum, payout) => sum + payout.payment_count, 0),
    [payouts.items]
  );
  const latestPaidPayout = useMemo(() => {
    const paidPayouts = payouts.items.filter(
      (payout) => payout.status === 'paid' && payout.paid_at
    );

    if (paidPayouts.length === 0) {
      return null;
    }

    return paidPayouts.reduce((latest, current) => {
      const latestDate = new Date(latest.paid_at ?? latest.created_at).getTime();
      const currentDate = new Date(current.paid_at ?? current.created_at).getTime();
      return currentDate > latestDate ? current : latest;
    });
  }, [payouts.items]);

  return (
    <div className={styles.layout}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Healer payouts</p>
          <h1 className={styles.title}>Payout history and transfer details</h1>
          <p className={styles.body}>
            Review every admin-processed payout, including transfer references,
            timestamps, and the bank account snapshot used for each payout.
          </p>
        </div>
      </section>

      {payoutsError ? (
        <section className={styles.statusNotice}>
          <p className={styles.statusNoticeTitle}>Payouts unavailable</p>
          <p className={styles.statusNoticeBody}>{payoutsError}</p>
        </section>
      ) : null}

      <>
          <section className={`${styles.summaryGrid} ${styles.earningsSummaryGrid}`.trim()}>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Amount received</p>
              <p className={styles.summaryValue}>
                {formatMoney(receivedPayoutTotal, summary.currency)}
              </p>
              <p className={styles.sectionBody}>Total amount marked paid for the visible payouts.</p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>In transit</p>
              <p className={styles.summaryValue}>
                {formatMoney(pendingPayoutTotal, summary.currency)}
              </p>
              <p className={styles.sectionBody}>Amount currently waiting for transfer completion.</p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Consultations covered</p>
              <p className={styles.summaryValue}>{coveredConsultationCount}</p>
              <p className={styles.sectionBody}>Total consultations included in the visible payouts.</p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Latest received payout</p>
              <p className={styles.summaryValue}>
                {latestPaidPayout
                  ? formatMoney(latestPaidPayout.healer_payout_subunits, latestPaidPayout.currency)
                  : 'None yet'}
              </p>
              <p className={styles.sectionBody}>
                {latestPaidPayout
                  ? `Paid on ${formatDateTime(latestPaidPayout.paid_at)}`
                  : 'Your next completed payout will show up here.'}
              </p>
            </article>
          </section>

          <section className={styles.payoutWorkspace}>
            <article className={`${styles.panel} ${styles.payoutListPanel}`.trim()}>
              <div className={styles.panelHeader}>
                <div className={styles.payoutTableToolbar}>
                  <div>
                    <p className={styles.eyebrow}>History</p>
                    <h2 className={styles.sectionTitle}>Processed payout batches</h2>
                    <p className={styles.sectionBody}>
                      Review payout history in a table and click any row to inspect the
                      transfer ID, status timeline, and payout-time bank snapshot.
                    </p>
                  </div>

                  <label className={styles.payoutTableFilterField}>
                    <span className={styles.inputLabel}>Payout status</span>
                    <select
                      className={styles.input}
                      value={status}
                      onChange={(event) => {
                        setStatus(event.target.value as HealerPayoutListStatus);
                        setPage(1);
                      }}
                      disabled={payoutsLoading}
                    >
                      {STATUS_FILTERS.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className={styles.payoutListMeta}>
                  <p className={styles.sectionBody}>
                    Page {payouts.page} of {payouts.total_pages}
                  </p>
                  {payoutsLoading ? (
                    <p className={styles.summaryLabel}>Updating...</p>
                  ) : null}
                </div>
              </div>

              {payouts.items.length === 0 ? (
                <div className={styles.emptyPanelState}>
                  <p className={styles.statusNoticeTitle}>No payouts yet</p>
                  <p className={styles.statusNoticeBody}>
                    No payout batches match this filter right now.
                  </p>
                </div>
              ) : (
                <div className={styles.earningsTableWrap}>
                  <table className={styles.earningsTable} aria-busy={payoutsLoading}>
                    <thead>
                      <tr>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Payout window</th>
                        <th>Payments</th>
                        <th>Created</th>
                        <th>Transfer ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.items.map((payout) => {
                        const isSelected = detailDrawerOpen && selectedPayoutId === payout.id;

                        return (
                          <tr
                            key={payout.id}
                            tabIndex={0}
                            role="button"
                            aria-label={`Open payout details for ${formatMoney(
                              payout.healer_payout_subunits,
                              payout.currency
                            )}`}
                            className={`${styles.payoutTableRow} ${
                              isSelected ? styles.payoutTableRowActive : ''
                            }`.trim()}
                            onClick={() => openPayoutDetail(payout.id)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openPayoutDetail(payout.id);
                              }
                            }}
                          >
                            <td>
                              <strong className={styles.payoutTableAmount}>
                                {formatMoney(payout.healer_payout_subunits, payout.currency)}
                              </strong>
                            </td>
                            <td>
                              <span
                                className={`${styles.statusBadge} ${getStatusClassName(
                                  payout.status
                                )}`.trim()}
                              >
                                {formatStatus(payout.status)}
                              </span>
                            </td>
                            <td>{formatPeriod(payout.period_from, payout.period_to)}</td>
                            <td>
                              {payout.payment_count} payment
                              {payout.payment_count === 1 ? '' : 's'}
                            </td>
                            <td>{formatDateTime(payout.created_at)}</td>
                            <td>{payout.transfer_reference ?? 'NA'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {payouts.total_pages > 1 ? (
                <div className={styles.payoutPagination}>
                  {Array.from({ length: payouts.total_pages }, (_, index) => {
                    const nextPage = index + 1;
                    const isActive = nextPage === payouts.page;

                    return (
                      <button
                        key={nextPage}
                        type="button"
                        className={`${styles.payoutPaginationButton} ${
                          isActive ? styles.payoutPaginationButtonActive : ''
                        }`.trim()}
                        onClick={() => setPage(nextPage)}
                        disabled={payoutsLoading || isActive}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        {nextPage}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </article>
          </section>

          {detailDrawerOpen ? (
            <div
              className={styles.payoutDrawerOverlay}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setDetailDrawerOpen(false);
                }
              }}
            >
              <aside
                className={styles.payoutDrawer}
                role="dialog"
                aria-modal="true"
                aria-label="Payout details"
              >
                <div className={styles.payoutDrawerHeader}>
                  <div>
                    <p className={styles.eyebrow}>Details</p>
                  </div>
                  <button
                    type="button"
                    className={styles.payoutDrawerClose}
                    aria-label="Close payout details"
                    onClick={() => setDetailDrawerOpen(false)}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {detailError ? (
                  <div className={styles.statusNotice}>
                    <p className={styles.statusNoticeTitle}>Payout detail unavailable</p>
                    <p className={styles.statusNoticeBody}>{detailError}</p>
                  </div>
                ) : detailLoading ? (
                  <HealerPortalLoadingState
                    title="Loading payout detail"
                    body="Fetching transfer details for this payout batch."
                    metricCount={0}
                    panelCount={1}
                  />
                ) : selectedPayout ? (
                  <div className={styles.payoutDetailStack}>
                    <div className={styles.payoutDetailHero}>
                      <div>
                        <p className={styles.summaryLabel}>Payout Amount</p>
                        <p className={styles.payoutDetailAmount}>
                          {formatMoney(
                            selectedPayout.healer_payout_subunits,
                            selectedPayout.currency
                          )}
                        </p>
                      </div>
                      <span
                        className={`${styles.statusBadge} ${getStatusClassName(
                          selectedPayout.status
                        )}`.trim()}
                      >
                        {formatStatus(selectedPayout.status)}
                      </span>
                    </div>

                    <div className={styles.payoutDetailGrid}>
                      <div className={styles.payoutDetailItem}>
                        <p className={styles.summaryLabel}>Gross Amount</p>
                        <p className={styles.payoutDetailValue}>
                          {formatMoney(
                            selectedPayout.gross_collected_subunits,
                            selectedPayout.currency
                          )}
                        </p>
                      </div>
                      <div className={styles.payoutDetailItem}>
                        <p className={styles.summaryLabel}>Service charge</p>
                        <p className={styles.payoutDetailValue}>
                          {formatMoney(
                            selectedPayout.service_charge_subunits,
                            selectedPayout.currency
                          )}
                        </p>
                      </div>
                      <div className={styles.payoutDetailItem}>
                        <p className={styles.summaryLabel}>No. of Consultations</p>
                        <p className={styles.payoutDetailValue}>{selectedPayout.payment_count}</p>
                      </div>
                      <div className={styles.payoutDetailItem}>
                        <p className={styles.summaryLabel}>Payout window</p>
                        <p className={styles.payoutDetailValue}>
                          {formatPeriod(selectedPayout.period_from, selectedPayout.period_to)}
                        </p>
                      </div>
                    </div>

                    <div className={styles.payoutTimelineCard}>
                      <div className={styles.payoutTimelineRow}>
                        <span className={styles.summaryLabel}>Created</span>
                        <strong>{formatDateTime(selectedPayout.created_at)}</strong>
                      </div>
                      <div className={styles.payoutTimelineRow}>
                        <span className={styles.summaryLabel}>Paid</span>
                        <strong>{formatDateTime(selectedPayout.paid_at)}</strong>
                      </div>
                      <div className={styles.payoutTimelineRow}>
                        <span className={styles.summaryLabel}>Cancelled</span>
                        <strong>{formatDateTime(selectedPayout.cancelled_at)}</strong>
                      </div>
                      <div className={styles.payoutTimelineRow}>
                        <span className={styles.summaryLabel}>Transaction ID</span>
                        <strong>
                          {selectedPayout.transfer_reference ?? 'Not available yet'}
                        </strong>
                      </div>
                      {selectedPayout.cancellation_reason ? (
                        <div className={styles.payoutTimelineNote}>
                          <p className={styles.summaryLabel}>Cancellation reason</p>
                          <p className={styles.sectionBody}>
                            {selectedPayout.cancellation_reason}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    <div className={styles.payoutBankCard}>
                      {selectedPayout.bank_account.saved ? (
                        <div className={styles.bankSnapshotCard}>
                          <div className={styles.bankSnapshotTop}>
                            <div className={styles.bankSnapshotNameRow}>
                              <p className={styles.bankSnapshotBankName}>
                                {selectedPayout.bank_account.bank_name}
                              </p>
                              <span className={styles.infoTooltip}>
                                <button
                                  type="button"
                                  className={styles.infoTooltipButton}
                                  aria-label="Bank account details info"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" style={{ width: '10px', height: '10px' }}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-5M12 8h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                </button>
                                <span className={styles.infoTooltipPopup} role="tooltip">
                                  This is the A/C details associated with this payment and
                                  might differ from any changes that you might have made to
                                  your account details
                                </span>
                              </span>
                            </div>
                            <span className={styles.bankSnapshotType}>
                              {selectedPayout.bank_account.account_type}
                            </span>
                          </div>

                          <div className={styles.bankSnapshotNumberBlock}>
                            <p className={styles.bankSnapshotLabel}>Account Number</p>
                            <p className={styles.bankSnapshotNumber}>
                              {selectedPayout.bank_account.account_number_masked}
                            </p>
                          </div>

                          <div className={styles.bankSnapshotGrid}>
                            <div className={styles.bankSnapshotItem}>
                              <p className={styles.bankSnapshotLabel}>A/C Holder Name</p>
                              <p className={styles.bankSnapshotValue}>
                                {selectedPayout.bank_account.account_holder_name}
                              </p>
                            </div>
                            <div className={styles.bankSnapshotItem}>
                              <p className={styles.bankSnapshotLabel}>IFSC Code</p>
                              <p className={styles.bankSnapshotValue}>
                                {selectedPayout.bank_account.ifsc_code}
                              </p>
                            </div>
                            <div className={styles.bankSnapshotItem}>
                              <p className={styles.bankSnapshotLabel}>Account Type</p>
                              <p className={styles.bankSnapshotValue}>
                                {selectedPayout.bank_account.account_type}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className={styles.sectionBody}>
                          Bank details were not captured for this payout batch.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className={styles.emptyPanelState}>
                    <p className={styles.statusNoticeTitle}>Select a payout</p>
                    <p className={styles.statusNoticeBody}>
                      Choose a payout batch from the table to view its transfer details.
                    </p>
                  </div>
                )}
              </aside>
            </div>
          ) : null}
      </>
    </div>
  );
}
