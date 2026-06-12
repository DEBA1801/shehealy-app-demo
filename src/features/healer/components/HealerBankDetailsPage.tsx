'use client';

import { useMemo, useState, type FormEvent } from 'react';

import styles from './HealerBankDetailsPage.module.css';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';
import type {
  HealerBankAccountRecord,
  HealerBankAccountsResponse,
} from '../lib/healerPayments.ts';
import {
  getBankNameForIfsc,
  INDIAN_BANK_OPTIONS,
} from '../lib/indianBanks.ts';
import {
  Building2,
  User,
  CreditCard,
  CheckCircle2,
  Trash2,
  Plus,
  AlertCircle,
  Check,
  Edit,
  X,
  ShieldCheck,
  Info,
  ChevronRight,
  ArrowRight,
  Globe
} from 'lucide-react';

type HealerBankDetailsPageProps = {
  initialBankAccounts: HealerBankAccountsResponse;
};

type BankFormState = {
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  account_type: 'savings' | 'current';
};

const emptyBankForm: BankFormState = {
  account_holder_name: '',
  account_number: '',
  ifsc_code: '',
  bank_name: '',
  account_type: 'savings',
};

const OTHER_BANK_VALUE = '__other_bank__';

function formatDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'recently';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function isKnownIndianBankName(value: string): boolean {
  return INDIAN_BANK_OPTIONS.some((bank) => bank.name === value);
}

function buildFormFromAccount(account: HealerBankAccountRecord): BankFormState {
  return {
    account_holder_name: account.account_holder_name,
    account_number: '',
    ifsc_code: account.ifsc_code,
    bank_name: account.bank_name,
    account_type: account.account_type,
  };
}

export default function HealerBankDetailsPage({
  initialBankAccounts,
}: HealerBankDetailsPageProps) {
  const [bankAccounts, setBankAccounts] =
    useState<HealerBankAccountsResponse>(initialBankAccounts);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [replacementPrimaryAccountId, setReplacementPrimaryAccountId] = useState<string>('');
  const [bankForm, setBankForm] = useState<BankFormState>(emptyBankForm);
  const [bankSaving, setBankSaving] = useState(false);
  const [bankMessage, setBankMessage] = useState<string | null>(null);
  const [bankError, setBankError] = useState<string | null>(null);
  const [customBankSelected, setCustomBankSelected] = useState(false);

  const selectedAccount = useMemo(
    () => bankAccounts.accounts.find((account) => account.id === selectedAccountId) ?? null,
    [bankAccounts.accounts, selectedAccountId]
  );
  const deleteTargetAccount = useMemo(
    () => bankAccounts.accounts.find((account) => account.id === deleteTargetId) ?? null,
    [bankAccounts.accounts, deleteTargetId]
  );
  const alternativeAccounts = useMemo(
    () =>
      deleteTargetAccount
        ? bankAccounts.accounts.filter((account) => account.id !== deleteTargetAccount.id)
        : [],
    [bankAccounts.accounts, deleteTargetAccount]
  );

  function applyBankAccountsResponse(
    response: HealerBankAccountsResponse,
    message: string | null = null
  ) {
    setBankAccounts(response);
    setSelectedAccountId(null);
    setDeleteTargetId(null);
    setReplacementPrimaryAccountId('');
    setBankForm(emptyBankForm);
    setCustomBankSelected(false);
    setBankMessage(message);
    setBankError(null);
  }

  async function handleBankSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBankSaving(true);
    setBankError(null);
    setBankMessage(null);

    try {
      const response = await clientAuthedFetchJson<HealerBankAccountsResponse>(
        '/api/healer/bank-accounts',
        {
          method: selectedAccount ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            selectedAccount
              ? { account_id: selectedAccount.id, ...bankForm }
              : bankForm
          ),
          defaultErrorMessage: 'Unable to save bank account.',
        }
      );

      applyBankAccountsResponse(
        response,
        selectedAccount ? 'Bank account details updated.' : 'Bank account details saved.'
      );
    } catch (error) {
      setBankError(error instanceof Error ? error.message : 'Unable to save bank account.');
    } finally {
      setBankSaving(false);
    }
  }

  async function handleSetPrimary(accountId: string) {
    setBankSaving(true);
    setBankError(null);
    setBankMessage(null);

    try {
      const response = await clientAuthedFetchJson<HealerBankAccountsResponse>(
        '/api/healer/bank-accounts',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ account_id: accountId }),
          defaultErrorMessage: 'Unable to update primary bank account.',
        }
      );

      applyBankAccountsResponse(response, 'Primary payout account updated.');
    } catch (error) {
      setBankError(
        error instanceof Error ? error.message : 'Unable to update primary bank account.'
      );
    } finally {
      setBankSaving(false);
    }
  }

  async function handleDeleteAccount(accountId: string) {
    setBankSaving(true);
    setBankError(null);
    setBankMessage(null);

    const searchParams = new URLSearchParams({ accountId });
    if (replacementPrimaryAccountId) {
      searchParams.set('replacementPrimaryAccountId', replacementPrimaryAccountId);
    }

    try {
      const response = await clientAuthedFetchJson<HealerBankAccountsResponse>(
        `/api/healer/bank-accounts?${searchParams.toString()}`,
        {
          method: 'DELETE',
          defaultErrorMessage: 'Unable to delete bank account.',
        }
      );

      applyBankAccountsResponse(response, 'Bank account deleted.');
    } catch (error) {
      setBankError(error instanceof Error ? error.message : 'Unable to delete bank account.');
    } finally {
      setBankSaving(false);
    }
  }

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
        <div className={styles.heroContent}>
          <div className={styles.heroIconWrapper}>
            <Building2 size={24} />
          </div>
          <div>
            <p className={styles.eyebrow}>Bank details</p>
            <h1 className={styles.title}>Add your bank account for payouts</h1>
            <p className={styles.body}>
              This is where SheHealy will send your payout payments.
            </p>
          </div>
        </div>
      </section>

      {bankAccounts.accounts.length === 0 ? (
        <section className={styles.statusNotice}>
          <AlertCircle className={styles.alertIcon} size={20} />
          <div>
            <p className={styles.statusNoticeTitle}>Complete payout setup</p>
            <p className={styles.statusNoticeBody}>
              Add your bank account now so the admin team can send your future payouts
              without delays.
            </p>
          </div>
        </section>
      ) : null}

      {bankMessage ? (
        <section className={styles.statusNoticeSuccess}>
          <CheckCircle2 className={styles.successIcon} size={20} />
          <div>
            <p className={styles.statusNoticeTitle}>{bankMessage}</p>
          </div>
        </section>
      ) : null}

      {bankError ? (
        <section className={styles.statusNotice}>
          <AlertCircle className={styles.alertIcon} size={20} />
          <div>
            <p className={styles.statusNoticeTitle}>Bank account error</p>
            <p className={styles.statusNoticeBody}>{bankError}</p>
          </div>
        </section>
      ) : null}

      <div className={styles.bankDetailsLayout}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <p className={styles.eyebrow}>Payout destination</p>
            <h2 className={styles.sectionTitle}>
              {selectedAccount ? 'Update bank details' : 'Add a bank account'}
            </h2>
            <p className={styles.sectionBody}>
              {selectedAccount
                ? 'Edit the selected account on the left. Saved accounts remain view-only on the right.'
                : 'Add one or more payout accounts, then choose which one should receive future payouts.'}
            </p>
          </div>

          <form className={styles.bankAccountForm} onSubmit={handleBankSubmit}>
            {selectedAccount ? (
              <div className={styles.bankDetailsHelperCard}>
                <p className={styles.statusNoticeTitle}>Update bank details</p>
                <p className={styles.statusNoticeBody}>
                  For security, enter the full account number again when replacing your
                  payout account details.
                </p>
              </div>
            ) : null}

            <div className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account holder name</span>
              <div className={styles.inputContainer}>
                <User className={styles.inputIcon} size={18} />
                <input
                  className={styles.inputWithIcon}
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
              </div>
            </div>

            <div className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account number</span>
              <div className={styles.inputContainer}>
                <CreditCard className={styles.inputIcon} size={18} />
                <input
                  className={styles.inputWithIcon}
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
              </div>
            </div>

            <div className={styles.fieldStack}>
              <span className={styles.inputLabel}>IFSC code</span>
              <div className={styles.inputContainer}>
                <Building2 className={styles.inputIcon} size={18} />
                <input
                  className={styles.inputWithIcon}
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
              </div>
            </div>

            <div className={styles.fieldStack}>
              <span className={styles.inputLabel}>Bank name</span>
              <div className={styles.inputContainer}>
                <Building2 className={styles.inputIcon} size={18} />
                <select
                  className={styles.inputWithIcon}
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
              </div>
              {showCustomBankInput ? (
                <div className={styles.inputContainer} style={{ marginTop: '8px' }}>
                  <Building2 className={styles.inputIcon} size={18} />
                  <input
                    className={styles.inputWithIcon}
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
                </div>
              ) : null}
              <span className={styles.inputHint}>
                Your bank account will be detected automatically. Select another
                bank only if it does not appear in the list.
              </span>
            </div>

            <div className={styles.fieldStack}>
              <span className={styles.inputLabel}>Account type</span>
              <div className={styles.inputContainer}>
                <ShieldCheck className={styles.inputIcon} size={18} />
                <select
                  className={styles.inputWithIcon}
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
              </div>
            </div>

            <div className={styles.formActionRow}>
              {selectedAccount ? (
                <button
                  type="button"
                  className={styles.secondaryAction}
                  onClick={() => {
                    setSelectedAccountId(null);
                    setBankForm(emptyBankForm);
                    setCustomBankSelected(false);
                    setBankError(null);
                  }}
                >
                  <X size={16} style={{ marginRight: '6px' }} />
                  Cancel edit
                </button>
              ) : null}
              <button
                type="submit"
                className={styles.primaryAction}
                disabled={bankSaving}
              >
                {bankSaving
                  ? 'Saving...'
                  : selectedAccount
                    ? 'Update bank details'
                    : 'Save bank details'}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <p className={styles.eyebrow}>Saved bank accounts</p>
            <h2 className={styles.sectionTitle}>Saved bank accounts</h2>
            <p className={styles.sectionBody}>
              Saved accounts stay view-only here. Choose one Primary payout account
              for future payouts.
            </p>
          </div>

          {bankAccounts.accounts.length === 0 ? (
            <div className={styles.emptyPanelState}>
              <p className={styles.statusNoticeTitle}>No bank accounts saved yet</p>
              <p className={styles.statusNoticeBody}>
                Add your first payout account using the form on the left.
              </p>
            </div>
          ) : (
            <div className={styles.bankAccountCardList}>
              {bankAccounts.accounts.map((account) => {
                const isDeleting = deleteTargetId === account.id;

                return (
                  <article
                    key={account.id}
                    className={`${styles.bankAccountCard} ${
                      account.is_primary ? styles.bankAccountCardPrimary : ''
                    }`.trim()}
                  >
                    <div className={styles.bankAccountCardHeader}>
                      <div className={styles.cardHeaderInfo}>
                        <div className={styles.cardIconWrapper}>
                          <Building2 size={20} />
                        </div>
                        <div>
                          <p className={styles.summaryLabel}>{account.bank_name}</p>
                          <h3 className={styles.sectionTitle}>{account.account_number_masked}</h3>
                        </div>
                      </div>
                      {account.is_primary ? (
                        <span className={styles.bankPrimaryBadge}>Primary payout account</span>
                      ) : null}
                    </div>

                    <div className={styles.bankAccountCardGrid}>
                      <div>
                        <p className={styles.summaryLabel}>Account holder</p>
                        <p className={styles.sectionBody}>{account.account_holder_name}</p>
                      </div>
                      <div>
                        <p className={styles.summaryLabel}>IFSC code</p>
                        <p className={styles.sectionBody}>{account.ifsc_code}</p>
                      </div>
                      <div>
                        <p className={styles.summaryLabel}>Account type</p>
                        <p className={styles.sectionBody}>{account.account_type}</p>
                      </div>
                      <div>
                        <p className={styles.summaryLabel}>Last updated</p>
                        <p className={styles.sectionBody}>{formatDateTime(account.updated_at)}</p>
                      </div>
                    </div>

                    <div className={styles.bankAccountCardActions}>
                      <button
                        type="button"
                        className={styles.secondaryAction}
                        onClick={() => {
                          setSelectedAccountId(account.id);
                          setBankForm(buildFormFromAccount(account));
                          setCustomBankSelected(!isKnownIndianBankName(account.bank_name));
                          setBankError(null);
                          setBankMessage(null);
                        }}
                      >
                        <Edit size={14} style={{ marginRight: '4px' }} />
                        Edit
                      </button>
                      {!account.is_primary ? (
                        <button
                          type="button"
                          className={styles.secondaryAction}
                          onClick={() => void handleSetPrimary(account.id)}
                          disabled={bankSaving}
                        >
                          <Check size={14} style={{ marginRight: '4px' }} />
                          Make primary
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={styles.secondaryAction}
                        onClick={() => {
                          setDeleteTargetId((current) => (current === account.id ? null : account.id));
                          setReplacementPrimaryAccountId('');
                          setBankError(null);
                          setBankMessage(null);
                        }}
                      >
                        <Trash2 size={14} style={{ marginRight: '4px' }} />
                        Delete bank account
                      </button>
                    </div>

                    {isDeleting ? (
                      <div className={styles.bankDeleteConfirm}>
                        {account.is_primary ? (
                          <>
                            <p className={styles.statusNoticeTitle}>
                              Choose a new primary account before deleting this one.
                            </p>
                            {alternativeAccounts.length > 0 ? (
                              <div className={styles.fieldStack} style={{ marginTop: '8px' }}>
                                <span className={styles.inputLabel}>Replacement primary account</span>
                                <div className={styles.inputContainer}>
                                  <Building2 className={styles.inputIcon} size={18} />
                                  <select
                                    className={styles.inputWithIcon}
                                    value={replacementPrimaryAccountId}
                                    onChange={(event) =>
                                      setReplacementPrimaryAccountId(event.target.value)
                                    }
                                  >
                                    <option value="" disabled>
                                      Select replacement account
                                    </option>
                                    {alternativeAccounts.map((alternative) => (
                                      <option key={alternative.id} value={alternative.id}>
                                        {alternative.bank_name} - {alternative.account_number_masked}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <p className={styles.statusNoticeBody}>
                                Add another bank account before deleting your primary payout account.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className={styles.statusNoticeBody}>
                            This account will be removed from your saved payout accounts.
                          </p>
                        )}

                        <div className={styles.bankAccountCardActions} style={{ marginTop: '8px' }}>
                          <button
                            type="button"
                            className={styles.secondaryAction}
                            onClick={() => {
                              setDeleteTargetId(null);
                              setReplacementPrimaryAccountId('');
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className={styles.primaryAction}
                            style={{ background: '#f43f5e', color: '#fff' }}
                            disabled={
                              bankSaving ||
                              (account.is_primary &&
                                (alternativeAccounts.length === 0 || !replacementPrimaryAccountId))
                            }
                            onClick={() => void handleDeleteAccount(account.id)}
                          >
                            Confirm delete
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
