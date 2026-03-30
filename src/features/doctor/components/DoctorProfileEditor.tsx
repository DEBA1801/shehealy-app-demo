'use client';

import { useEffect, useState } from 'react';

import styles from '@/src/features/doctor/components/DoctorProfileEditor.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import type { DoctorConsultationMode } from '@/src/features/doctor/lib/doctorConsultationModes';

export type DoctorProfileFormValue = {
  fullName: string;
  photoPath: string | null;
  photoUrl: string | null;
  licenseNumber: string;
  yearsExperience: string;
  bio: string;
  languages: string;
  specializationIds: number[];
  primarySpecializationId: number | null;
  consultationModes: DoctorConsultationMode[];
  feeAmount: string;
  isAcceptingPatients: boolean;
};

export type DoctorSpecializationOption = {
  id: number;
  name: string;
  code: string;
};

type DoctorProfileEditorProps = {
  initialValue: DoctorProfileFormValue;
  specializationOptions: DoctorSpecializationOption[];
  submitLabel: string;
  pending: boolean;
  variant?: 'default' | 'compact';
  onPhotoUpload: (file: File) => Promise<{
    photoPath: string;
    photoUrl: string;
  }>;
  onSubmit: (value: DoctorProfileFormValue) => Promise<void> | void;
};

const CONSULTATION_OPTIONS: Array<{
  value: DoctorConsultationMode;
  label: string;
}> = [
  { value: 'video', label: 'Video' },
  { value: 'voice', label: 'Voice' },
];

export function createEmptyDoctorProfileFormValue(
  fullName = ''
): DoctorProfileFormValue {
  return {
    fullName,
    photoPath: null,
    photoUrl: null,
    licenseNumber: '',
    yearsExperience: '',
    bio: '',
    languages: 'English',
    specializationIds: [],
    primarySpecializationId: null,
    consultationModes: ['video'],
    feeAmount: '',
    isAcceptingPatients: true,
  };
}

function getValidationErrors(value: DoctorProfileFormValue): string[] {
  const errors: string[] = [];

  if (!value.fullName.trim()) {
    errors.push('Full name is required.');
  }

  if (!value.licenseNumber.trim()) {
    errors.push('License number is required.');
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

export default function DoctorProfileEditor({
  initialValue,
  specializationOptions,
  submitLabel,
  pending,
  variant = 'default',
  onPhotoUpload,
  onSubmit,
}: DoctorProfileEditorProps) {
  const isCompact = variant === 'compact';
  const [value, setValue] = useState<DoctorProfileFormValue>(initialValue);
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

  function toggleMode(mode: DoctorConsultationMode) {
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
            <ProfilePhoto
              src={value.photoUrl}
              alt={value.fullName ? `${value.fullName} profile photo` : 'Doctor profile photo'}
              size="lg"
            />
            <div className={styles.photoCopy}>
              <span className={styles.label}>Profile photo</span>
              <p className={styles.photoBody}>
                Add a clear headshot so patients can recognize and trust your profile.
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
        </div>
      </section>

      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Listing</p>
            <h3 className={styles.sectionTitle}>Bio and positioning</h3>
          </div>
          <p className={styles.sectionBody}>
            Summarize your practice clearly so patients can quickly understand your fit.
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
            placeholder="Describe the kind of support you offer, who you commonly work with, and what patients can expect."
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
                checked={value.isAcceptingPatients}
                onChange={(event) =>
                  setValue((current) => ({
                    ...current,
                    isAcceptingPatients: event.target.checked,
                  }))
                }
              />
              <span>I am currently accepting new patients on SheHealy</span>
            </label>
          </div>
        </div>
      </section>

      <div className={styles.formFooter}>
        <p className={styles.footerNote}>
          Changes update your directory listing and operational doctor settings.
        </p>
        <button className={styles.submitButton} type="submit" disabled={pending || uploadingPhoto}>
          {pending ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
