'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import type {
  DoctorBankAccountSummary,
  DoctorEarningsRange,
  DoctorEarningsResponse,
} from '@/src/features/doctor/lib/doctorPayments';

type DoctorEarningsPageProps = {
  initialEarnings: DoctorEarningsResponse;
  initialBankAccount: DoctorBankAccountSummary;
};

const RANGE_OPTIONS: Array<{ id: DoctorEarningsRange; label: string }> = [
  { id: '7d', label: '7 days' },
  { id: '1m', label: '1 month' },
  { id: '3m', label: '3 months' },
  { id: '1y', label: '1 year' },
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
  }).format(date);
}

function formatModeLabel(value: string): string {
  switch (value) {
    case 'video':
      return 'Video';
    case 'voice':
      return 'Voice';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return value.replace(/_/g, ' ');
  }
}

export default function DoctorEarningsPage({
  initialEarnings,
  initialBankAccount,
}: DoctorEarningsPageProps) {
  const [range, setRange] = useState<DoctorEarningsRange>(initialEarnings.range);
  const [earnings, setEarnings] = useState<DoctorEarningsResponse>(initialEarnings);
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [earningsError, setEarningsError] = useState<string | null>(null);
  const firstRangeLoad = useRef(true);

  useEffect(() => {
    if (firstRangeLoad.current) {
      firstRangeLoad.current = false;
      return;
    }

    let cancelled = false;
    setEarningsLoading(true);
    setEarningsError(null);

    clientAuthedFetchJson<DoctorEarningsResponse>(`/api/doctor/earnings?range=${range}`, {
      defaultErrorMessage: 'Unable to load earnings.',
    })
      .then((response) => {
        if (!cancelled) {
          setEarnings(response);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setEarningsError(
            error instanceof Error ? error.message : 'Unable to load earnings.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setEarningsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const summary = earnings.summary;
  const bankAccount = initialBankAccount;

  return (
    <div className={styles.layout}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Doctor earnings</p>
          <h1 className={styles.title}>Payments and payout overview</h1>
          <p className={styles.body}>
            Review captured consultation payments, SheHealy service charges, and
            your estimated payout totals.
          </p>
        </div>

        <label className={styles.heroFilterField}>
          <span className={styles.inputLabel}>Earnings timeframe</span>
          <select
            className={styles.input}
            value={range}
            onChange={(event) => setRange(event.target.value as DoctorEarningsRange)}
            disabled={earningsLoading}
          >
            {RANGE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      {earningsError ? (
        <section className={styles.statusNotice}>
          <p className={styles.statusNoticeTitle}>Earnings unavailable</p>
          <p className={styles.statusNoticeBody}>{earningsError}</p>
        </section>
      ) : null}

      {earningsLoading ? (
        <DoctorPortalLoadingState
          title="Loading earnings"
          body="Fetching captured consultation payments for this timeframe."
          metricCount={4}
          panelCount={1}
        />
      ) : (
        <>
          <section className={`${styles.panel} ${styles.payoutSetupHeroCard}`.trim()}>
            <div className={styles.payoutSetupHeader}>
              <div className={styles.panelHeader}>
                <p className={styles.eyebrow}>Payout setup</p>
                <span className={styles.payoutSetupStatusPill}>
                  {bankAccount.saved ? 'Payouts ready' : 'Payouts not set up'}
                </span>
                <h2 className={styles.sectionTitle}>
                  {bankAccount.saved ? 'Primary payout account' : 'Add your primary payout account'}
                </h2>
                <p className={styles.sectionBody}>
                  {bankAccount.saved
                    ? 'Your earnings will be deposited into the primary account shown below. You can manage payout destinations any time from the dedicated bank details workspace.'
                    : 'Choose the bank account where SheHealy should deposit your doctor payouts. You can update it any time from your bank details workspace.'}
                </p>
              </div>
              <ul className={styles.payoutSetupChecklist}>
                <li>Used for doctor payouts only</li>
                <li>You can update this anytime</li>
                <li>Multiple accounts supported</li>
              </ul>
            </div>

            {bankAccount.saved ? (
              <div className={`${styles.bankAccountSummary} ${styles.payoutSetupAccountCard}`.trim()}>
                <div className={styles.payoutSetupAccountIdentity}>
                  <div className={styles.bankAccountCardHeader}>
                    <div>
                      <p className={styles.summaryLabel}>{bankAccount.bank_name}</p>
                      <h3 className={styles.sectionTitle}>{bankAccount.account_number_masked}</h3>
                    </div>
                    <span className={styles.bankPrimaryBadge}>Primary payout account</span>
                  </div>
                  <p className={styles.sectionBody}>
                    {bankAccount.account_holder_name} | {bankAccount.ifsc_code} |{' '}
                    {bankAccount.account_type}
                  </p>
                  <p className={styles.inputHint}>
                    Last updated {formatDateTime(bankAccount.updated_at)}.
                  </p>
                </div>
                <Link href="/doctor/bank-details" className={styles.secondaryAction}>
                  Manage bank details
                </Link>
              </div>
            ) : (
              <div className={styles.bankSetupNotice}>
                <div>
                  <p className={styles.statusNoticeTitle}>Complete payout setup</p>
                  <p className={styles.statusNoticeBody}>
                    Add the bank account where you want SheHealy to send your payout
                    payments. You can now find this under Earnings &gt; Bank details.
                  </p>
                </div>
                <Link href="/doctor/bank-details" className={styles.primaryAction}>
                  Add bank details
                </Link>
              </div>
            )}
          </section>

          <section className={`${styles.summaryGrid} ${styles.earningsSummaryGrid}`.trim()}>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Gross collected</p>
              <p className={styles.summaryValue}>
                {formatMoney(summary.gross_earnings_subunits, summary.currency)}
              </p>
              <p className={styles.sectionBody}>
                Total captured payments from patients in this timeframe.
              </p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Your payout</p>
              <p className={styles.summaryValue}>
                {formatMoney(summary.doctor_share_subunits, summary.currency)}
              </p>
              <p className={styles.sectionBody}>
                This is the amount you will receive in your bank account.
              </p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>SheHealy platform charges</p>
              <p className={styles.summaryValue}>
                {formatMoney(summary.service_charge_subunits, summary.currency)}
              </p>
              <p className={styles.sectionBody}>
                These charges includes our commission and other platform operational
                charges.
              </p>
            </article>
            <article className={styles.summaryCard}>
              <p className={styles.summaryLabel}>Paid consultations</p>
              <p className={styles.summaryValue}>
                {summary.captured_consultation_count}
              </p>
              <p className={styles.sectionBody}>Captured consultation payments.</p>
            </article>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <p className={styles.eyebrow}>Reconciliation</p>
              <h2 className={styles.sectionTitle}>Captured consultations</h2>
              <p className={styles.sectionBody}>
                Use this view to understand each captured payment and the payout
                amount available for admin reconciliation.
              </p>
            </div>

            <div className={styles.earningsTableWrap}>
              <table className={styles.earningsTable}>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Consultation</th>
                    <th>Captured</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th>Collected</th>
                    <th>SheHealy service charge</th>
                    <th>Your share</th>
                  </tr>
                </thead>
                <tbody>
                  {earnings.consultations.length === 0 ? (
                    <tr>
                      <td colSpan={8} className={styles.earningsEmptyCell}>
                        No captured consultation payments in this timeframe.
                      </td>
                    </tr>
                  ) : (
                    earnings.consultations.map((consultation) => (
                      <tr key={consultation.payment_id}>
                        <td>{consultation.patient_name}</td>
                        <td>{formatDateTime(consultation.starts_at)}</td>
                        <td>{formatDateTime(consultation.captured_at)}</td>
                        <td>{formatModeLabel(consultation.consultation_mode)}</td>
                        <td>
                          <span className={`${styles.statusBadge} ${styles.statusApproved}`.trim()}>
                            Captured
                          </span>
                        </td>
                        <td>
                          {formatMoney(
                            consultation.amount_subunits,
                            consultation.currency
                          )}
                        </td>
                        <td>
                          {formatMoney(
                            consultation.service_charge_subunits,
                            consultation.currency
                          )}
                        </td>
                        <td>
                          {formatMoney(
                            consultation.doctor_share_subunits,
                            consultation.currency
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
