'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import type { HealerRecord } from '@/src/shared/lib/healers';
import type { HealieConsultationMissingField, HealieConsultationGender } from '../lib/healieProfile';
import {
  getHealieConsultationProfileMissingFields,
  HEALIE_CONSULTATION_GENDER_OPTIONS,
  isValidPastDateOfBirth,
  isValidHealiePhoneNumber,
  normalizeHealieDateOfBirth,
  normalizeHealieFullName,
  normalizeHealiePhoneNumber,
} from '../lib/healieProfile';
import {
  MISSING_FIELD_LABELS,
  getOrderedMissingFields,
  buildBookingReturnPath,
} from '../lib/healerBookingFlow';
import HealerBookingCard from './HealerBookingCard';
import styles from './HealerBookingModal.module.css';

type HealerBookingModalProps = {
  healer: HealerRecord;
  initialSelectedSlotId?: string;
  onClose: () => void;
  isPortal?: boolean;
};

type MeApiResponse =
  | {
      authenticated: true;
      profile_complete: boolean;
      consultation_profile_complete: boolean;
      user?: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      consultation_profile?: {
        date_of_birth: string | null;
        gender: HealieConsultationGender | null;
        gender_self_describe: string | null;
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

export default function HealerBookingModal({
  healer,
  initialSelectedSlotId,
  onClose,
  isPortal = true,
}: HealerBookingModalProps) {
  const [loading, setLoading] = useState(true);
  const [meData, setMeData] = useState<MeApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittingProfile, setSubmittingProfile] = useState(false);

  // Form states for missing consultation profile fields
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<HealieConsultationGender | ''>('');
  const [genderSelfDescribe, setGenderSelfDescribe] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  // Local override to transition to ready to book state after successful PATCH
  const [localConsultationComplete, setLocalConsultationComplete] = useState(false);

  async function fetchMe() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/healie/me?view=full');
      if (!response.ok) {
        throw new Error('Failed to load session details.');
      }
      const data = (await response.json()) as MeApiResponse;
      setMeData(data);

      if (data.authenticated) {
        setFullName(data.user?.full_name || '');
        setDob(data.consultation_profile?.date_of_birth || '');
        setGender(data.consultation_profile?.gender || '');
        setGenderSelfDescribe(data.consultation_profile?.gender_self_describe || '');
        setPhoneNumber(data.consultation_profile?.phone_number || '');
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'An error occurred.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchMe();
  }, []);

  if (loading) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
          <div className={styles.loaderContainer}>
            <span className={styles.loader} />
            <p>Loading booking details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !meData) {
    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
          <div className={styles.errorContainer}>
            <h2>Something went wrong</h2>
            <p>{error || 'Unable to retrieve booking session.'}</p>
            <button className={styles.retryButton} onClick={() => void fetchMe()}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // State 1: Signed out
  if (!meData.authenticated) {
    const returnPath = buildBookingReturnPath(healer.id, initialSelectedSlotId, isPortal);
    const authUrl = `/auth?next=${encodeURIComponent(returnPath)}`;

    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
          <div className={styles.stateContainer}>
            <p className={styles.kicker}>Authentication Required</p>
            <h2 className={styles.title}>Sign in to book a session</h2>
            <p className={styles.description}>
              You need to be signed in to your Healie account to choose a slot and book a consultation with this healer.
            </p>
            <div className={styles.actions}>
              <Link className={styles.primaryButton} href={authUrl}>
                Sign In to Continue
              </Link>
              <button className={styles.secondaryButton} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // State 2a: Onboarding / main profile incomplete (no profile row at all)
  if (!meData.profile_complete) {
    const returnPath = buildBookingReturnPath(healer.id, initialSelectedSlotId, isPortal);
    const onboardingUrl = `/healie/onboarding?next=${encodeURIComponent(returnPath)}`;

    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
          <div className={styles.stateContainer}>
            <p className={styles.kicker}>Onboarding Required</p>
            <h2 className={styles.title}>Complete your onboarding</h2>
            <p className={styles.description}>
              Before booking a consultation, please complete the core onboarding and accept the terms of service.
            </p>
            <div className={styles.actions}>
              <Link className={styles.primaryButton} href={onboardingUrl}>
                Go to Onboarding
              </Link>
              <button className={styles.secondaryButton} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Determine missing fields dynamically
  const missingFields = getHealieConsultationProfileMissingFields({
    full_name: fullName,
    date_of_birth: dob,
    gender: gender || null,
    gender_self_describe: genderSelfDescribe || null,
    phone_number: phoneNumber,
  });

  const isProfileComplete = missingFields.length === 0 || localConsultationComplete;

  // State 2b: Missing consultation details
  if (!isProfileComplete) {
    const orderedMissing = getOrderedMissingFields(missingFields);

    const handleSaveProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      // Validate inputs locally
      if (orderedMissing.includes('full_name') && !normalizeHealieFullName(fullName)) {
        setError('Please enter your full name.');
        return;
      }
      if (orderedMissing.includes('date_of_birth') && (!normalizeHealieDateOfBirth(dob) || !isValidPastDateOfBirth(dob))) {
        setError('Please enter a valid date of birth in the past.');
        return;
      }
      if (orderedMissing.includes('gender') && !gender) {
        setError('Please select your gender.');
        return;
      }
      if (orderedMissing.includes('gender_self_describe') && gender === 'self_describe' && !genderSelfDescribe.trim()) {
        setError('Please describe your gender.');
        return;
      }
      if (orderedMissing.includes('phone_number') && (!normalizeHealiePhoneNumber(phoneNumber) || !isValidHealiePhoneNumber(phoneNumber))) {
        setError('Please enter a valid phone number.');
        return;
      }

      setSubmittingProfile(true);
      try {
        const response = await fetch('/api/healie/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            full_name: fullName,
            date_of_birth: dob,
            gender: gender,
            gender_self_describe: gender === 'self_describe' ? genderSelfDescribe : null,
            phone_number: phoneNumber,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Failed to save details.');
        }

        setLocalConsultationComplete(true);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : 'Failed to save details.');
      } finally {
        setSubmittingProfile(false);
      }
    };

    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
            &times;
          </button>
          <div className={styles.stateContainer}>
            <p className={styles.kicker}>Profile Incomplete</p>
            <h2 className={styles.title}>Complete your consultation details</h2>
            <p className={styles.description}>
              We need a few details to set up your consultation profile before you can book.
            </p>

            <form onSubmit={(e) => void handleSaveProfile(e)} className={styles.form}>
              {orderedMissing.map((field) => {
                const label = MISSING_FIELD_LABELS[field];

                if (field === 'full_name') {
                  return (
                    <label key={field} className={styles.formField}>
                      <span>{label}</span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        disabled={submittingProfile}
                        required
                      />
                    </label>
                  );
                }

                if (field === 'date_of_birth') {
                  return (
                    <label key={field} className={styles.formField}>
                      <span>{label}</span>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        disabled={submittingProfile}
                        required
                      />
                    </label>
                  );
                }

                if (field === 'gender') {
                  return (
                    <div key={field} className={styles.formField}>
                      <span>{label}</span>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as HealieConsultationGender)}
                        disabled={submittingProfile}
                        required
                      >
                        <option value="">Select your gender</option>
                        {HEALIE_CONSULTATION_GENDER_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {gender === 'self_describe' && (
                        <div style={{ marginTop: '12px' }}>
                          <label className={styles.formField}>
                            <span>{MISSING_FIELD_LABELS.gender_self_describe}</span>
                            <input
                              type="text"
                              value={genderSelfDescribe}
                              onChange={(e) => setGenderSelfDescribe(e.target.value)}
                              placeholder="How would you describe your gender?"
                              disabled={submittingProfile}
                              required
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                }

                if (field === 'gender_self_describe') {
                  if (orderedMissing.includes('gender')) {
                    return null;
                  }
                  return (
                    <label key={field} className={styles.formField}>
                      <span>{label}</span>
                      <input
                        type="text"
                        value={genderSelfDescribe}
                        onChange={(e) => setGenderSelfDescribe(e.target.value)}
                        placeholder="How would you describe your gender?"
                        disabled={submittingProfile}
                        required
                      />
                    </label>
                  );
                }

                if (field === 'phone_number') {
                  return (
                    <label key={field} className={styles.formField}>
                      <span>{label}</span>
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="Enter your phone number (e.g. +919999999999)"
                        disabled={submittingProfile}
                        required
                      />
                    </label>
                  );
                }

                return null;
              })}

              {error && <div className={styles.formError}>{error}</div>}

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={submittingProfile}
                >
                  {submittingProfile ? 'Saving...' : 'Save & Continue'}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={onClose}
                  disabled={submittingProfile}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // State 3: Ready to Book (Render the compact HealerBookingCard)
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modalLarge} onClick={(e) => e.stopPropagation()}>
        <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
          &times;
        </button>
        <div className={styles.modalScrollContent}>
          <div className={styles.modalHeader}>
            <p className={styles.kicker}>Book Consultation</p>
            <h2 className={styles.modalTitle}>Book session with {healer.name}</h2>
          </div>
          <HealerBookingCard
            healer={healer}
            initialSelectedSlotId={initialSelectedSlotId}
            isCompact={true}
            isPortal={isPortal}
          />
        </div>
      </div>
    </div>
  );
}
