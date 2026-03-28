'use client';

import { useEffect, useState } from 'react';

import styles from '@/src/components/DoctorProfileEditor.module.css';
import type { DoctorConsultationMode } from '@/src/lib/doctors';

export type DoctorProfileFormValue = {
  fullName: string;
  licenseNumber: string;
  yearsExperience: string;
  bio: string;
  languages: string;
  consultationModes: DoctorConsultationMode[];
  feeAmount: string;
  feeCurrency: string;
  isAcceptingPatients: boolean;
};

type DoctorProfileEditorProps = {
  initialValue: DoctorProfileFormValue;
  submitLabel: string;
  pending: boolean;
  onSubmit: (value: DoctorProfileFormValue) => Promise<void> | void;
};

const CONSULTATION_OPTIONS: Array<{
  value: DoctorConsultationMode;
  label: string;
}> = [
  { value: 'video', label: 'Video' },
  { value: 'voice', label: 'Voice' },
  { value: 'chat', label: 'Chat' },
  { value: 'in_person', label: 'In person' },
];

export function createEmptyDoctorProfileFormValue(
  fullName = ''
): DoctorProfileFormValue {
  return {
    fullName,
    licenseNumber: '',
    yearsExperience: '',
    bio: '',
    languages: 'English',
    consultationModes: ['video'],
    feeAmount: '',
    feeCurrency: 'INR',
    isAcceptingPatients: true,
  };
}

export default function DoctorProfileEditor({
  initialValue,
  submitLabel,
  pending,
  onSubmit,
}: DoctorProfileEditorProps) {
  const [value, setValue] = useState<DoctorProfileFormValue>(initialValue);

  useEffect(() => {
    setValue(initialValue);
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

  return (
    <form
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(value);
      }}
    >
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

        <label className={styles.field}>
          <span className={styles.label}>Fee currency</span>
          <input
            className={styles.input}
            value={value.feeCurrency}
            onChange={(event) =>
              setValue((current) => ({ ...current, feeCurrency: event.target.value }))
            }
            placeholder="INR"
          />
        </label>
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

      <button className={styles.submitButton} type="submit" disabled={pending}>
        {pending ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}
