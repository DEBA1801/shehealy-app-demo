'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import { DoctorPortalLoadingState } from '@/src/features/doctor/components/DoctorPortalStates';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import type {
  DoctorBankAccountSummary,
  DoctorEarningsRange,
  DoctorEarningsResponse,
} from '@/src/features/doctor/lib/doctorPayments';
import {
  getBankNameForIfsc,
  INDIAN_BANK_OPTIONS,
} from '@/src/features/doctor/lib/indianBanks';

type DoctorEarningsPageProps = {
  initialEarnings: DoctorEarningsResponse;
  initialBankAccount: DoctorBankAccountSummary;
};

type BankFormState = {
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
};

const RANGE_OPTIONS: Array<{ id: DoctorEarningsRange; label: string }> = [
  { id: '7d', label: '7 days' },
  { id: '1m', label: '1 month' },
  { id: '3m', label: '3 months' },
  { id: '1y', label: '1 year' },
];

const emptyBankForm: BankFormState = {
  account_holder_name: '',
  account_number: '',
  ifsc_code: '',
  bank_name: '',
  account_type: 'savings',
};

const OTHER_BANK_VALUE = '__other_bank__';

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

function isKnownIndianBankName(value: string): boolean {
  return INDIAN_BANK_OPTIONS.some((bank) => bank.name === value);
}

export default function DoctorEarningsPage({
  initialEarnings,
  initialBankAccount,
}: DoctorEarningsPageProps) {
  const [range, setRange] = useState<DoctorEarningsRange>(initialEarnings.range);
  const [earnings, setEarnings] = useState<DoctorEarningsResponse>(initialEarnings);
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [earningsError, setEarningsError] = useState<string | null>(null);
  const [bankAccount, setBankAccount] =
    useState<DoctorBankAccountSummary>(initialBankAccount);
  const [bankForm, setBankForm] = useState<BankFormState>(emptyBankForm);
  const [editingBankAccount, setEditingBankAccount] = useState(!initialBankAccount.saved);
  const [bankSaving, setBankSaving] = useState(false);
  const [bankMessage, setBankMessage] = useState<string | null>(null);
  const [bankError, setBankError] = useState<string | null>(null);
  const [customBankSelected, setCustomBankSelected] = useState(false);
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

  async function handleBankSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBankSaving(true);
    setBankError(null);
    setBankMessage(null);

    try {
      const response = await clientAuthedFetchJson<DoctorBankAccountSummary>(
        '/api/doctor/bank-account',
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bankForm),
          defaultErrorMessage: 'Unable to save bank account.',
        }
      );

      setBankAccount(response);
      setBankForm(emptyBankForm);
      setCustomBankSelected(false);
      setEditingBankAccount(false);
      setBankMessage('Bank account details saved.');
    } catch (error) {
      setBankError(error instanceof Error ? error.message : 'Unable to save bank account.');
    } finally {
      setBankSaving(false);
    }
  }

  const summary = earnings.summary;
  const selectedBankValue = customBankSelected
    ? OTHER_BANK_VALUE
    : bankForm.bank_name
    ? isKnownIndianBankName(bankForm.bank_name)
      ? bankForm.bank_name
      : OTHER_BANK_VALUE
    : '';
  const showCustomBankInput = customBankSelected || selectedBankValue === OTHER_BANK_VALUE;

  return (
    <div className={styles.layout}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Doctor earnings</p>
          <h1 className={styles.title}>Payments and bank details</h1>
          <p className={styles.body}>
            Review captured consultation payments, SheHealy service charges, and
            your estimated payout details.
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

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <p className={styles.eyebrow}>Bank account</p>
          <h2 className={styles.sectionTitle}>Payout details</h2>
          <p className={styles.sectionBody}>
            Account numbers are encrypted before storage. Only masked details are
            shown here after saving.
          </p>
        </div>

        {bankMessage ? (
          <div className={styles.statusNoticeSuccess}>
            <p className={styles.statusNoticeTitle}>{bankMessage}</p>
          </div>
        ) : null}

        {bankError ? (
          <div className={styles.statusNotice}>
            <p className={styles.statusNoticeTitle}>Bank account error</p>
            <p className={styles.statusNoticeBody}>{bankError}</p>
          </div>
        ) : null}

        {bankAccount.saved && !editingBankAccount ? (
          <div className={styles.bankAccountSummary}>
            <div>
              <p className={styles.summaryLabel}>{bankAccount.bank_name}</p>
              <h3 className={styles.sectionTitle}>{bankAccount.account_number_masked}</h3>
              <p className={styles.sectionBody}>
                {bankAccount.account_holder_name} | {bankAccount.ifsc_code} |{' '}
                {bankAccount.account_type}
              </p>
            </div>
            <button
              type="button"
              className={`${styles.secondaryAction} ${styles.bankEditAction}`.trim()}
              onClick={() => {
                setEditingBankAccount(true);
                setBankMessage(null);
                setBankError(null);
              }}
            >
              Edit details
            </button>
          </div>
        ) : (
          <form className={styles.bankAccountForm} onSubmit={handleBankSubmit}>
            <label className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account holder name</span>
              <input
                className={styles.input}
                value={bankForm.account_holder_name}
                onChange={(event) =>
                  setBankForm((current) => ({
                    ...current,
                    account_holder_name: event.target.value,
                  }))
                }
                autoComplete="name"
                required
              />
            </label>
            <label className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account number</span>
              <input
                className={styles.input}
                value={bankForm.account_number}
                onChange={(event) =>
                  setBankForm((current) => ({
                    ...current,
                    account_number: event.target.value,
                  }))
                }
                inputMode="numeric"
                autoComplete="off"
                required
              />
            </label>
            <label className={styles.fieldStack}>
              <span className={styles.inputLabel}>IFSC code</span>
              <input
                className={styles.input}
                value={bankForm.ifsc_code}
                onChange={(event) => {
                  const nextIfscCode = event.target.value.toUpperCase();
                  const nextBankName = getBankNameForIfsc(nextIfscCode);

                  setBankForm((current) => ({
                    ...current,
                    ifsc_code: nextIfscCode,
                    bank_name: nextBankName ?? current.bank_name,
                  }));
                  if (nextBankName) {
                    setCustomBankSelected(false);
                  }
                }}
                autoCapitalize="characters"
                required
              />
            </label>
            <label className={styles.fieldStack}>
              <span className={styles.inputLabel}>Bank name</span>
              <select
                className={styles.input}
                value={selectedBankValue}
                onChange={(event) => {
                  const isOtherBank = event.target.value === OTHER_BANK_VALUE;

                  setCustomBankSelected(isOtherBank);
                  setBankForm((current) => ({
                    ...current,
                    bank_name: isOtherBank ? '' : event.target.value,
                  }));
                }}
                required
              >
                <option value="" disabled>
                  Select bank
                </option>
                {INDIAN_BANK_OPTIONS.map((bank) => (
                  <option key={bank.code} value={bank.name}>
                    {bank.name}
                  </option>
                ))}
                <option value={OTHER_BANK_VALUE}>Other bank</option>
              </select>
              {showCustomBankInput ? (
                <input
                  className={styles.input}
                  value={bankForm.bank_name}
                  onChange={(event) =>
                    setBankForm((current) => ({
                      ...current,
                      bank_name: event.target.value,
                    }))
                  }
                  placeholder="Enter bank name"
                  required
                />
              ) : null}
              <span className={styles.inputHint}>
                Your bank account will be detected automatically. Select others if you
                don't find it in the list.
              </span>
            </label>
            <label className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account type</span>
              <select
                className={styles.input}
                value={bankForm.account_type}
                onChange={(event) =>
                  setBankForm((current) => ({
                    ...current,
                    account_type: event.target.value as BankFormState['account_type'],
                  }))
                }
              >
                <option value="savings">Savings</option>
                <option value="current">Current</option>
              </select>
            </label>

            <div className={styles.formActionRow}>
              {bankAccount.saved ? (
                <button
                  type="button"
                  className={styles.secondaryAction}
                  onClick={() => {
                    setEditingBankAccount(false);
                    setBankForm(emptyBankForm);
                    setCustomBankSelected(false);
                    setBankError(null);
                  }}
                >
                  Cancel
                </button>
              ) : null}
              <button
                type="submit"
                className={styles.primaryAction}
                disabled={bankSaving}
              >
                {bankSaving ? 'Saving...' : 'Save bank details'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
