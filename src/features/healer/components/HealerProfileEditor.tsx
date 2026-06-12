'use client';

import { useEffect, useState } from 'react';

import styles from './HealerProfileEditor.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import type { HealerConsultationMode } from '../lib/healerConsultationModes.ts';
import type { HealerEducationEntry } from '@/src/features/healer/lib/healerAuth';

export type HealerProfileFormValue = {
  fullName: string;
  photoPath: string | null;
  photoUrl: string | null;
  phoneNumber: string;
  licenseNumber: string;
  yearsExperience: string;
  bio: string;
  languages: string;
  education: HealerEducationEntry[];
  specializationIds: number[];
  primarySpecializationId: number | null;
  consultationModes: HealerConsultationMode[];
  feeAmount: string;
  isAcceptingHealies: boolean;
};

export type HealerSpecializationOption = {
  id: number;
  name: string;
  code: string;
};

type HealerProfileEditorProps = {
  initialValue: HealerProfileFormValue;
  specializationOptions: HealerSpecializationOption[];
  submitLabel: string;
  pending: boolean;
  succeeded?: boolean;
  variant?: 'default' | 'compact';
  isVerifiedHealer?: boolean;
  onPhotoUpload: (file: File) => Promise<{
    photoPath: string;
    photoUrl: string;
  }>;
  onSubmit: (value: HealerProfileFormValue) => Promise<void> | void;
};

const CONSULTATION_OPTIONS: Array<{
  value: HealerConsultationMode;
  label: string;
}> = [
  { value: 'video', label: 'Video' },
  { value: 'voice', label: 'Voice' },
];

export function createEmptyHealerProfileFormValue(
  fullName = ''
): HealerProfileFormValue {
  return {
    fullName,
    photoPath: null,
    photoUrl: null,
    phoneNumber: '',
    licenseNumber: '',
    yearsExperience: '',
    bio: '',
    languages: 'English',
    education: [{ school_college: '', degree: '', passing_year: '' }],
    specializationIds: [],
    primarySpecializationId: null,
    consultationModes: ['video'],
    feeAmount: '',
    isAcceptingHealies: true,
  };
}

function getValidationErrors(value: HealerProfileFormValue): string[] {
  const errors: string[] = [];

  if (!value.fullName.trim()) {
    errors.push('Full name is required.');
  }

  if (!value.licenseNumber.trim()) {
    errors.push('License number is required.');
  }

  if (!value.phoneNumber.trim()) {
    errors.push('Mobile number is required.');
  }

  const yearsExperience = Number(value.yearsExperience);

  if (!Number.isFinite(yearsExperience) || yearsExperience < 0) {
    errors.push('Years of experience must be a valid number.');
  }

  if (value.bio.trim().length < 24) {
    errors.push('Bio and services summary must be at least 24 characters.');
  }

  if (
    value.languages
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean).length === 0
  ) {
    errors.push('At least one language is required.');
  }

  if (value.education.length === 0) {
    errors.push('At least one educational qualification is required.');
  } else {
    for (const entry of value.education) {
      if (!entry.school_college.trim() || !entry.degree.trim() || !entry.passing_year.trim()) {
        errors.push('All educational qualifications must have a school/college, degree, and passing year.');
        break;
      }
    }
  }

  if (value.specializationIds.length === 0) {
    errors.push('Select at least one mental health specialization.');
  }

  if (
    value.primarySpecializationId === null ||
    !value.specializationIds.includes(value.primarySpecializationId)
  ) {
    errors.push('Choose a primary specialization.');
  }

  if (value.consultationModes.length === 0) {
    errors.push('Select at least one consultation mode.');
  }

  if (
    value.feeAmount.trim() &&
    (!Number.isFinite(Number(value.feeAmount)) || Number(value.feeAmount) < 0)
  ) {
    errors.push('Consultation fee must be a valid positive number.');
  }

  return errors;
}

export default function HealerProfileEditor({
  initialValue,
  specializationOptions,
  submitLabel,
  pending,
  succeeded = false,
  variant = 'default',
  isVerifiedHealer = false,
  onPhotoUpload,
  onSubmit,
}: HealerProfileEditorProps) {
  const isCompact = variant === 'compact';
  const [value, setValue] = useState<HealerProfileFormValue>(initialValue);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    setValue(initialValue);
    setPhotoMessage(null);
    setPhotoError(null);
    setValidationErrors([]);
  }, [initialValue]);

  function toggleMode(mode: HealerConsultationMode) {
    setValue((current) => {
      const exists = current.consultationModes.includes(mode);
      const consultationModes = exists
        ? current.consultationModes.filter((entry) => entry !== mode)
        : [...current.consultationModes, mode];

      return {
        ...current,
        consultationModes:
          consultationModes.length > 0 ? consultationModes : current.consultationModes,
      };
    });
  }

  function toggleSpecialization(specializationId: number) {
    setValue((current) => {
      const exists = current.specializationIds.includes(specializationId);
      const specializationIds = exists
        ? current.specializationIds.filter((entry) => entry !== specializationId)
        : [...current.specializationIds, specializationId];

      return {
        ...current,
        specializationIds,
        primarySpecializationId: exists
          ? current.primarySpecializationId === specializationId
            ? specializationIds[0] ?? null
            : current.primarySpecializationId
          : current.primarySpecializationId ?? specializationId,
      };
    });
  }

  function handlePrimarySpecializationChange(specializationId: number | null) {
    setValue((current) => {
      if (specializationId === null) {
        return {
          ...current,
          specializationIds: [],
          primarySpecializationId: null,
        };
      }

      return {
        ...current,
        specializationIds: current.specializationIds.includes(specializationId)
          ? current.specializationIds
          : [...current.specializationIds, specializationId],
        primarySpecializationId: specializationId,
      };
    });
  }

  async function handlePhotoSelection(file: File | null) {
    if (!file) {
      return;
    }

    setUploadingPhoto(true);
    setPhotoMessage(null);
    setPhotoError(null);

    try {
      const uploadedPhoto = await onPhotoUpload(file);

      setValue((current) => ({
        ...current,
        photoPath: uploadedPhoto.photoPath,
        photoUrl: uploadedPhoto.photoUrl,
      }));
      setPhotoMessage('Photo uploaded. Save changes to publish it to your profile.');
    } catch (error) {
      setPhotoError(
        error instanceof Error ? error.message : 'Failed to upload the profile photo.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handlePhotoRemoval() {
    setValue((current) => ({
      ...current,
      photoPath: null,
      photoUrl: null,
    }));
    setPhotoError(null);
    setPhotoMessage('Photo removed. Save changes to update your profile.');
  }

  return (
    <form
      className={`${styles.form} ${isCompact ? styles.formCompact : ''}`.trim()}
      onSubmit={async (event) => {
        event.preventDefault();
        const nextValidationErrors = getValidationErrors(value);

        if (nextValidationErrors.length > 0) {
          setValidationErrors(nextValidationErrors);
          return;
        }

        await onSubmit(value);
      }}
    >
      {validationErrors.length > 0 ? (
        <div className={styles.validationCard}>
          <p className={styles.validationTitle}>Please fix these before saving</p>
          <ul className={styles.validationList}>
            {validationErrors.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Identity</p>
            <h3 className={styles.sectionTitle}>Profile basics</h3>
          </div>
          <p className={styles.sectionBody}>
            Keep your credentials and public-facing identity easy to scan.
          </p>
        </div>

        <div className={`${styles.photoSection} ${isCompact ? styles.photoSectionCompact : ''}`}>
          <div className={styles.photoPreview}>
            <div className={styles.photoFrame}>
              <ProfilePhoto
                src={value.photoUrl}
                alt={value.fullName ? `${value.fullName} profile photo` : 'Healer profile photo'}
                size="lg"
              />
              {isVerifiedHealer && value.photoUrl ? (
                <span className={styles.verifiedPhotoBadge} aria-label="Verified healer">
                  <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                    <path d="M5.2 10.4 8.5 13.6 15.1 6.8" />
                  </svg>
                </span>
              ) : null}
              {value.photoUrl || value.photoPath ? (
                <button
                  type="button"
                  className={styles.photoRemoveButton}
                  onClick={handlePhotoRemoval}
                  disabled={pending || uploadingPhoto}
                  aria-label="Remove healer profile photo"
                >
                  <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
                    <path d="M7.2 5.2V4a1.2 1.2 0 0 1 1.2-1.2h3.2A1.2 1.2 0 0 1 12.8 4v1.2M4.8 5.2h10.4M6.1 7.4l.5 8.1a1.4 1.4 0 0 0 1.4 1.3h4a1.4 1.4 0 0 0 1.4-1.3l.5-8.1M8.7 9.1v5.1M11.3 9.1v5.1" />
                  </svg>
                </button>
              ) : null}
            </div>
            <div className={styles.photoCopy}>
              <span className={styles.label}>Profile photo</span>
              <p className={styles.photoBody}>
                Add a clear headshot so healies can recognize and trust your profile.
              </p>
              <label className={styles.photoButton}>
                <input
                  className={styles.fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    void handlePhotoSelection(event.target.files?.[0] ?? null);
                    event.currentTarget.value = '';
                  }}
                  disabled={pending || uploadingPhoto}
                />
                {uploadingPhoto
                  ? 'Uploading photo...'
                  : value.photoUrl
                    ? 'Replace photo'
                    : 'Upload photo'}
              </label>
            </div>
          </div>

          {photoMessage ? <p className={styles.photoMessage}>{photoMessage}</p> : null}
          {photoError ? <p className={styles.photoError}>{photoError}</p> : null}
        </div>

        <div className={styles.grid}>
          <label className={styles.field}>
            <span className={styles.label}>Full name</span>
            <input
              className={styles.input}
              value={value.fullName}
              onChange={(event) =>
                setValue((current) => ({ ...current, fullName: event.target.value }))
              }
              placeholder="Dr. Jane Doe"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>License number</span>
            <input
              className={styles.input}
              value={value.licenseNumber}
              onChange={(event) =>
                setValue((current) => ({ ...current, licenseNumber: event.target.value }))
              }
              placeholder="MED-12345"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Mobile number</span>
            <input
              className={styles.input}
              type="tel"
              autoComplete="tel"
              value={value.phoneNumber}
              onChange={(event) =>
                setValue((current) => ({ ...current, phoneNumber: event.target.value }))
              }
              placeholder="+91 98765 43210"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Years of experience</span>
            <input
              className={styles.input}
              inputMode="numeric"
              value={value.yearsExperience}
              onChange={(event) =>
                setValue((current) => ({ ...current, yearsExperience: event.target.value }))
              }
              placeholder="8"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Languages</span>
            <input
              className={styles.input}
              value={value.languages}
              onChange={(event) =>
                setValue((current) => ({ ...current, languages: event.target.value }))
              }
              placeholder="English, Hindi"
            />
          </label>

          <div className={styles.field}>
            <span className={styles.label}>Educational Qualifications & Certifications</span>
            <div className={styles.educationList}>
              {value.education.map((entry, index) => (
                <div key={index} className={styles.educationItem}>
                  <label className={styles.field}>
                    <span className={styles.label}>Degree / Certificate</span>
                    <input
                      className={styles.input}
                      value={entry.degree}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = { ...updated[index], degree: event.target.value };
                        setValue((current) => ({ ...current, education: updated }));
                      }}
                      placeholder="MBBS, MD, Certification"
                    />
                  </label>

                  <label className={styles.field}>
                    <span className={styles.label}>School / College / University</span>
                    <input
                      className={styles.input}
                      value={entry.school_college}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = { ...updated[index], school_college: event.target.value };
                        setValue((current) => ({ ...current, education: updated }));
                      }}
                      placeholder="All India Institute of Medical Sciences"
                    />
                  </label>

                  <label className={styles.field}>
                    <span className={styles.label}>Passing Year</span>
                    <input
                      className={styles.input}
                      value={entry.passing_year}
                      onChange={(event) => {
                        const updated = [...value.education];
                        updated[index] = { ...updated[index], passing_year: event.target.value };
                        setValue((current) => ({ ...current, education: updated }));
                      }}
                      placeholder="2020"
                    />
                  </label>

                  <button
                    type="button"
                    className={styles.educationDeleteButton}
                    onClick={() => {
                      const updated = value.education.filter((_, i) => i !== index);
                      setValue((current) => ({ ...current, education: updated }));
                    }}
                    title="Remove qualification"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
                      <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              className={styles.educationAddButton}
              onClick={() => {
                setValue((current) => ({
                  ...current,
                  education: [
                    ...current.education,
                    { school_college: '', degree: '', passing_year: '' },
                  ],
                }));
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Add Qualification / Certification</span>
            </button>
          </div>

          <label className={styles.field}>
            <span className={styles.label}>Consultation fee</span>
            <input
              className={styles.input}
              inputMode="decimal"
              value={value.feeAmount}
              onChange={(event) =>
                setValue((current) => ({ ...current, feeAmount: event.target.value }))
              }
              placeholder="1200"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Primary specialization</span>
            <select
              className={styles.input}
              value={value.primarySpecializationId ?? ''}
              onChange={(event) =>
                handlePrimarySpecializationChange(
                  event.target.value ? Number(event.target.value) : null
                )
              }
              disabled={specializationOptions.length === 0}
            >
              <option value="">
                {specializationOptions.length > 0
                  ? 'Select a specialization'
                  : 'No specializations available'}
              </option>
              {specializationOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Listing</p>
            <h3 className={styles.sectionTitle}>Bio and positioning</h3>
          </div>
          <p className={styles.sectionBody}>
            Summarize your practice clearly so healies can quickly understand your fit.
          </p>
        </div>

        <label className={styles.field}>
          <span className={styles.label}>Bio and services summary</span>
          <textarea
            className={styles.textarea}
            value={value.bio}
            onChange={(event) =>
              setValue((current) => ({ ...current, bio: event.target.value }))
            }
            placeholder="Describe the kind of support you offer, who you commonly work with, and what healies can expect."
          />
        </label>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Practice</p>
            <h3 className={styles.sectionTitle}>Clinical focus and availability</h3>
          </div>
          <p className={styles.sectionBody}>
            Highlight your key focus areas and keep your listing availability current.
          </p>
        </div>

        <div className={styles.selectionColumns}>
          <div className={styles.field}>
            <span className={styles.label}>Mental health specializations</span>
            <div className={styles.optionGrid}>
              {specializationOptions.map((option) => {
                const selected = value.specializationIds.includes(option.id);

                return (
                  <div key={option.id} className={styles.optionCard}>
                    <label className={styles.optionChoice}>
                      <input
                        className={styles.checkbox}
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleSpecialization(option.id)}
                      />
                      <div className={styles.optionCopy}>
                        <span>{option.name}</span>
                        <span className={styles.optionMeta}>{option.code}</span>
                      </div>
                    </label>
                    {selected ? (
                      <label className={styles.primarySelector}>
                        <input
                          className={styles.checkbox}
                          type="radio"
                          name="primary-specialization"
                          checked={value.primarySpecializationId === option.id}
                          onChange={() =>
                            setValue((current) => ({
                              ...current,
                              primarySpecializationId: option.id,
                            }))
                          }
                        />
                        <span>Primary</span>
                      </label>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.fieldStack}>
            <div className={styles.field}>
              <span className={styles.label}>Consultation modes</span>
              <div className={styles.optionGrid}>
                {CONSULTATION_OPTIONS.map((option) => (
                  <label key={option.value} className={styles.optionCard}>
                    <input
                      className={styles.checkbox}
                      type="checkbox"
                      checked={value.consultationModes.includes(option.value)}
                      onChange={() => toggleMode(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className={styles.toggleRow}>
              <input
                className={styles.checkbox}
                type="checkbox"
                checked={value.isAcceptingHealies}
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    isAcceptingHealies: event.target.checked,
                  }))
                }
              />
              <span>I am currently accepting new healies on SheHealy</span>
            </label>
          </div>
        </div>
      </section>

      <div className={styles.formFooter}>
        <p className={styles.footerNote}>
          Changes update your directory listing and operational healer settings.
        </p>
        <button
          className={styles.submitButton}
          type="submit"
          disabled={pending || uploadingPhoto || succeeded}
        >
          {pending ? (
            <span className={styles.buttonContent} aria-live="polite">
              <span className={styles.loadingSpinner} aria-hidden="true" />
              <span>Saving...</span>
            </span>
          ) : succeeded ? (
            <span className={styles.buttonContent} aria-live="polite">
              <span className={styles.saveSuccessIcon} aria-hidden="true" />
              <span>Saved</span>
            </span>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </form>
  );
}
