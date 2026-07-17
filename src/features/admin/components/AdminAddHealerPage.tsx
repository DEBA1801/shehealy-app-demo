"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  BriefcaseMedical,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clipboard,
  GraduationCap,
  IndianRupee,
  LoaderCircle,
  Mail,
  MapPin,
  Mic,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Video,
} from "lucide-react";
import React, { useEffect, useId, useMemo, useState } from "react";

import { useAdminAddHealer } from "../hooks/useAdminAddHealer";
import styles from "./AdminAddHealerPage.module.css";

type EducationItem = {
  school_college: string;
  degree: string;
  passing_year: string;
};

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
};

const WEEKDAYS = [
  { name: "Mon", value: 1 },
  { name: "Tue", value: 2 },
  { name: "Wed", value: 3 },
  { name: "Thu", value: 4 },
  { name: "Fri", value: 5 },
  { name: "Sat", value: 6 },
  { name: "Sun", value: 0 },
];

function Field({
  id,
  label,
  hint,
  required = false,
  children,
  className = "",
}: FieldProps) {
  return (
    <div className={`${styles.field} ${className}`}>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
        {required && (
          <>
            <span className={styles.requiredMark} aria-hidden="true">
              *
            </span>
            <span className={styles.srOnly}> (required)</span>
          </>
        )}
      </label>
      {children}
      {hint && (
        <p className={styles.fieldHint} id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

function SectionHeading({
  number,
  icon,
  title,
  description,
}: {
  number: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className={styles.sectionHeading}>
      <div className={styles.sectionIcon} aria-hidden="true">
        {icon}
      </div>
      <div>
        <div className={styles.sectionEyebrow}>Section {number}</div>
        <h2 className={styles.sectionTitle}>{title}</h2>
        <p className={styles.sectionDescription}>{description}</p>
      </div>
    </div>
  );
}

export default function AdminAddHealerPage() {
  const router = useRouter();
  const formId = useId();
  const {
    loading,
    error,
    successData,
    specializations,
    specializationsLoading,
    submitHealer,
    resetSuccess,
  } = useAdminAddHealer();

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [salutation, setSalutation] = useState<"Mr" | "Ms" | "Mrs" | "Dr">("Dr");
  const [specialization, setSpecialization] = useState<
    "Psychiatrist" | "Psychologist" | "Emotional Support Listener"
  >("Psychologist");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [yearsExperience, setYearsExperience] = useState("5");
  const [bio, setBio] = useState("");
  const [languagesStr, setLanguagesStr] = useState("English, Hindi");
  const [feeAmount, setFeeAmount] = useState("1000");
  const [autoApprove, setAutoApprove] = useState(true);
  const [education, setEducation] = useState<EducationItem[]>([
    { school_college: "", degree: "", passing_year: "" },
  ]);
  const [selectedSpecIds, setSelectedSpecIds] = useState<number[]>([]);
  const [primarySpecId, setPrimarySpecId] = useState<number | null>(null);
  const [consultationModes, setConsultationModes] = useState<("video" | "voice")[]>([
    "video",
  ]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [availDays, setAvailDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [availMode, setAvailMode] = useState<"video" | "voice">("video");
  const [locationLabel, setLocationLabel] = useState("Online via SheHealy");
  const [clientErrors, setClientErrors] = useState<string[]>([]);
  const [passwordCopied, setPasswordCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    if (!consultationModes.includes(availMode)) {
      setAvailMode(consultationModes[0]);
    }
  }, [availMode, consultationModes]);

  const completedSections = useMemo(
    () => [
      Boolean(email.trim() && fullName.trim() && phoneNumber.trim()),
      Boolean(
        education.some(
          (item) =>
            item.degree.trim() &&
            item.school_college.trim() &&
            item.passing_year.trim(),
        ) && selectedSpecIds.length > 0,
      ),
      Boolean(photoFile),
      availDays.length > 0 && Boolean(startTime && endTime),
    ],
    [
      availDays.length,
      education,
      email,
      endTime,
      fullName,
      phoneNumber,
      photoFile,
      selectedSpecIds.length,
      startTime,
    ],
  );

  const completionCount = completedSections.filter(Boolean).length;
  const progress = Math.round((completionCount / completedSections.length) * 100);

  const handleAddEducation = () => {
    setEducation((current) => [
      ...current,
      { school_college: "", degree: "", passing_year: "" },
    ]);
  };

  const handleRemoveEducation = (index: number) => {
    setEducation((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const handleEducationChange = (
    index: number,
    key: keyof EducationItem,
    value: string,
  ) => {
    setEducation((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    );
  };

  const handleSpecCheckboxToggle = (id: number) => {
    setSelectedSpecIds((current) => {
      const exists = current.includes(id);
      const next = exists ? current.filter((item) => item !== id) : [...current, id];

      if (exists && primarySpecId === id) {
        setPrimarySpecId(next[0] ?? null);
      } else if (!exists && primarySpecId === null) {
        setPrimarySpecId(id);
      }
      return next;
    });
  };

  const handleModeToggle = (mode: "video" | "voice") => {
    setConsultationModes((current) => {
      const exists = current.includes(mode);
      if (exists && current.length === 1) return current;
      return exists ? current.filter((item) => item !== mode) : [...current, mode];
    });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    setPhotoError(null);
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Choose an image smaller than 2 MB.");
      event.target.value = "";
      return;
    }

    setPhotoFile(file);
    setPhotoMimeType(file.type);
    setPhotoPreview(URL.createObjectURL(file));

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => setPhotoBase64(reader.result as string);
  };

  const handleDayToggle = (day: number) => {
    setAvailDays((current) =>
      current.includes(day)
        ? current.filter((currentDay) => currentDay !== day)
        : [...current, day],
    );
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setClientErrors([]);

    const errors: string[] = [];
    if (!email.trim()) errors.push("Enter the healer’s email address.");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.push("Enter a valid email address.");
    }
    if (!fullName.trim()) errors.push("Enter the healer’s full name.");
    if (!phoneNumber.trim()) errors.push("Enter the healer’s phone number.");
    if (salutation === "Dr" && !licenseNumber.trim()) {
      errors.push("Enter a license or RCI number for a doctor profile.");
    }

    const validEducation = education.filter(
      (item) =>
        item.school_college.trim() &&
        item.degree.trim() &&
        item.passing_year.trim(),
    );
    if (validEducation.length === 0) {
      errors.push("Add at least one complete education record.");
    }
    if (selectedSpecIds.length === 0) {
      errors.push("Select at least one area of expertise.");
    }
    if (!primarySpecId) {
      errors.push("Choose a primary area of expertise.");
    }
    if (availDays.length > 0 && endTime <= startTime) {
      errors.push("Availability end time must be later than the start time.");
    }

    if (errors.length > 0) {
      setClientErrors(errors);
      requestAnimationFrame(() => {
        document.getElementById(`${formId}-errors`)?.focus();
      });
      return;
    }

    const payload = {
      email: email.trim(),
      fullName: fullName.trim(),
      salutation,
      specialization,
      phoneNumber: phoneNumber.trim(),
      licenseNumber: licenseNumber.trim(),
      yearsExperience: Number.parseInt(yearsExperience, 10) || 0,
      bio: bio.trim(),
      languages: languagesStr
        .split(",")
        .map((language) => language.trim())
        .filter(Boolean),
      education: validEducation,
      specializationIds: selectedSpecIds,
      primarySpecializationId: primarySpecId,
      consultationModes,
      feeAmount: Number.parseFloat(feeAmount) || 0,
      photoBase64,
      photoMimeType,
      autoApprove,
      availability:
        availDays.length > 0
          ? {
              weekdays: availDays,
              startTime,
              endTime,
              timezone,
              mode: availMode,
              locationLabel,
            }
          : null,
    };

    try {
      await submitHealer(payload);
    } catch (submitError) {
      console.error(submitError);
    }
  };

  const handleResetForm = () => {
    setEmail("");
    setFullName("");
    setSalutation("Dr");
    setSpecialization("Psychologist");
    setPhoneNumber("");
    setLicenseNumber("");
    setYearsExperience("5");
    setBio("");
    setLanguagesStr("English, Hindi");
    setFeeAmount("1000");
    setAutoApprove(true);
    setEducation([{ school_college: "", degree: "", passing_year: "" }]);
    setSelectedSpecIds([]);
    setPrimarySpecId(null);
    setConsultationModes(["video"]);
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoBase64(null);
    setPhotoMimeType(null);
    setPhotoError(null);
    setAvailDays([1, 2, 3, 4, 5]);
    setStartTime("09:00");
    setEndTime("17:00");
    setTimezone("Asia/Kolkata");
    setAvailMode("video");
    setLocationLabel("Online via SheHealy");
    setPasswordCopied(false);
    setClientErrors([]);
    resetSuccess();
  };

  const copyPassword = async () => {
    if (!successData) return;
    await navigator.clipboard.writeText(successData.temporaryPassword);
    setPasswordCopied(true);
    window.setTimeout(() => setPasswordCopied(false), 2400);
  };

  if (successData) {
    return (
      <main className={styles.successPage}>
        <section className={styles.successCard} aria-labelledby="success-title">
          <div className={styles.successIcon}>
            <CheckCircle2 aria-hidden="true" />
          </div>
          <p className={styles.successEyebrow}>Account ready</p>
          <h1 className={styles.successTitle} id="success-title">
            {fullName} has been added
          </h1>
          <p className={styles.successDescription}>
            The healer profile and temporary sign-in credentials were created
            successfully.
          </p>

          <div className={styles.credentialsCard}>
            <div className={styles.credentialRow}>
              <div>
                <span className={styles.credentialLabel}>Email address</span>
                <span className={styles.credentialValue}>{email}</span>
              </div>
              <Mail aria-hidden="true" />
            </div>
            <div className={styles.credentialDivider} />
            <div className={styles.credentialRow}>
              <div>
                <span className={styles.credentialLabel}>Temporary password</span>
                <code className={styles.passwordValue}>
                  {successData.temporaryPassword}
                </code>
              </div>
              <button
                className={styles.copyButton}
                type="button"
                onClick={() => void copyPassword()}
                aria-live="polite"
              >
                {passwordCopied ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
                {passwordCopied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          <div className={styles.securityNote}>
            <ShieldCheck aria-hidden="true" />
            <p>
              Share these credentials through a secure channel. The healer should
              change the temporary password after signing in.
            </p>
          </div>

          <div className={styles.successActions}>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={handleResetForm}
            >
              Add another healer
            </button>
            <button
              className={styles.primaryButton}
              type="button"
              onClick={() =>
                router.push(`/admin/healers/${successData.healerUserId}`)
              }
            >
              View healer profile
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <button
          className={styles.backButton}
          type="button"
          onClick={() => router.push("/admin?workspace=healers")}
        >
          <ArrowLeft aria-hidden="true" />
          Healers
        </button>
        <div className={styles.headerContent}>
          <div>
            <h1 className={styles.pageTitle}>Add a healer</h1>
            <p className={styles.pageSubtitle}>
              Create a healer account manually
            </p>
          </div>
          <div className={styles.headerMeta}>
            <span>4 sections</span>
            <span aria-hidden="true">•</span>
            <span>About 5 minutes</span>
          </div>
        </div>
      </header>

      <form
        className={styles.form}
        onSubmit={handleFormSubmit}
        noValidate
        aria-describedby={`${formId}-required-note`}
      >
        <div className={styles.formColumn}>
          <p className={styles.requiredNote} id={`${formId}-required-note`}>
            Fields marked <span aria-hidden="true">*</span> are required.
          </p>

          {clientErrors.length > 0 && (
            <div
              className={styles.errorBanner}
              id={`${formId}-errors`}
              role="alert"
              tabIndex={-1}
            >
              <div className={styles.errorIcon} aria-hidden="true">
                !
              </div>
              <div>
                <h2>Review the highlighted information</h2>
                <ul>
                  {clientErrors.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {error && (
            <div className={styles.errorBanner} role="alert">
              <div className={styles.errorIcon} aria-hidden="true">
                !
              </div>
              <div>
                <h2>We couldn’t create this healer</h2>
                <p>{error}</p>
              </div>
            </div>
          )}

          <section className={styles.formSection} id="identity">
            <SectionHeading
              number="01"
              icon={<UserRound />}
              title="Account & identity"
              description="The contact and profile information used across the platform."
            />
            <div className={styles.fieldGrid}>
              <Field id="healer-email" label="Email address" required>
                <input
                  id="healer-email"
                  className={styles.input}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </Field>
              <Field id="healer-phone" label="Phone number" required>
                <input
                  id="healer-phone"
                  className={styles.input}
                  type="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(event) => setPhoneNumber(event.target.value)}
                  placeholder="+91 98765 43210"
                  required
                />
              </Field>
              <Field
                id="healer-name"
                label="Full name"
                required
                className={styles.fieldWide}
              >
                <div className={styles.nameFieldGroup}>
                  <select
                    className={`${styles.input} ${styles.salutationSelect}`}
                    value={salutation}
                    onChange={(event) =>
                      setSalutation(
                        event.target.value as "Mr" | "Ms" | "Mrs" | "Dr",
                      )
                    }
                    aria-label="Salutation"
                  >
                    <option value="Dr">Dr</option>
                    <option value="Mr">Mr</option>
                    <option value="Ms">Ms</option>
                    <option value="Mrs">Mrs</option>
                  </select>
                  <input
                    id="healer-name"
                    className={styles.input}
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Aarav Mehta"
                    required
                  />
                </div>
              </Field>
              <Field
                id="healer-profile-type"
                label="Profile type"
                hint="This controls how the practitioner is described in the directory."
                className={styles.fieldWide}
                required
              >
                <select
                  id="healer-profile-type"
                  className={styles.input}
                  value={specialization}
                  onChange={(event) =>
                    setSpecialization(
                      event.target.value as
                        | "Psychiatrist"
                        | "Psychologist"
                        | "Emotional Support Listener",
                    )
                  }
                >
                  <option value="Psychiatrist">Psychiatrist</option>
                  <option value="Psychologist">Psychologist</option>
                  <option value="Emotional Support Listener">
                    Emotional Support Listener
                  </option>
                </select>
              </Field>
            </div>
          </section>

          <section className={styles.formSection} id="professional">
            <SectionHeading
              number="02"
              icon={<BriefcaseMedical />}
              title="Professional profile"
              description="Qualifications, expertise, pricing, and consultation details."
            />
            <div className={styles.fieldGrid}>
              <Field
                id="healer-license"
                label="License / RCI number"
                required={salutation === "Dr"}
                hint={
                  salutation === "Dr"
                    ? "Required for profiles using the Dr salutation."
                    : "Add a registration number when applicable."
                }
              >
                <input
                  id="healer-license"
                  className={styles.input}
                  type="text"
                  value={licenseNumber}
                  onChange={(event) => setLicenseNumber(event.target.value)}
                  placeholder="RCI-12345-REG"
                  required={salutation === "Dr"}
                />
              </Field>
              <Field id="healer-experience" label="Years of experience">
                <input
                  id="healer-experience"
                  className={styles.input}
                  type="number"
                  inputMode="numeric"
                  value={yearsExperience}
                  onChange={(event) => setYearsExperience(event.target.value)}
                  min="0"
                  max="80"
                />
              </Field>
              <Field id="healer-fee" label="Consultation fee">
                <div className={styles.inputWithPrefix}>
                  <IndianRupee aria-hidden="true" />
                  <input
                    id="healer-fee"
                    className={styles.input}
                    type="number"
                    inputMode="decimal"
                    value={feeAmount}
                    onChange={(event) => setFeeAmount(event.target.value)}
                    min="0"
                    aria-label="Consultation fee in INR"
                  />
                  <span>INR</span>
                </div>
              </Field>
              <Field
                id="healer-languages"
                label="Languages"
                hint="Separate multiple languages with commas."
              >
                <input
                  id="healer-languages"
                  className={styles.input}
                  type="text"
                  value={languagesStr}
                  onChange={(event) => setLanguagesStr(event.target.value)}
                  placeholder="English, Hindi, Bengali"
                  aria-describedby="healer-languages-hint"
                />
              </Field>
              <Field
                id="healer-bio"
                label="Profile bio"
                hint={`${bio.length}/600 characters`}
                className={styles.fieldWide}
              >
                <textarea
                  id="healer-bio"
                  className={`${styles.input} ${styles.textarea}`}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  placeholder="Summarize the healer’s qualifications, areas of focus, and therapeutic approach."
                  rows={5}
                  maxLength={600}
                  aria-describedby="healer-bio-hint"
                />
              </Field>
            </div>

            <fieldset className={styles.subsection}>
              <legend className={styles.subsectionLegend}>
                <span>
                  <GraduationCap aria-hidden="true" />
                  Education
                </span>
                <span className={styles.requiredText}>Required</span>
              </legend>
              <p className={styles.subsectionDescription}>
                Add at least one completed degree or professional qualification.
              </p>
              <div className={styles.educationList}>
                {education.map((item, index) => (
                  <div className={styles.educationCard} key={`education-${index}`}>
                    <div className={styles.educationCardHeader}>
                      <span>Qualification {index + 1}</span>
                      {education.length > 1 && (
                        <button
                          className={styles.iconButtonDanger}
                          type="button"
                          onClick={() => handleRemoveEducation(index)}
                          aria-label={`Remove qualification ${index + 1}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className={styles.educationGrid}>
                      <Field
                        id={`degree-${index}`}
                        label="Degree / qualification"
                        required
                        className={styles.educationDegree}
                      >
                        <input
                          id={`degree-${index}`}
                          className={styles.input}
                          type="text"
                          value={item.degree}
                          onChange={(event) =>
                            handleEducationChange(index, "degree", event.target.value)
                          }
                          placeholder="MA in Clinical Psychology"
                          required
                        />
                      </Field>
                      <Field
                        id={`institution-${index}`}
                        label="Institution"
                        required
                        className={styles.educationInstitution}
                      >
                        <input
                          id={`institution-${index}`}
                          className={styles.input}
                          type="text"
                          value={item.school_college}
                          onChange={(event) =>
                            handleEducationChange(
                              index,
                              "school_college",
                              event.target.value,
                            )
                          }
                          placeholder="University or college"
                          required
                        />
                      </Field>
                      <Field
                        id={`passing-year-${index}`}
                        label="Year"
                        required
                        className={styles.educationYear}
                      >
                        <input
                          id={`passing-year-${index}`}
                          className={styles.input}
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={item.passing_year}
                          onChange={(event) =>
                            handleEducationChange(
                              index,
                              "passing_year",
                              event.target.value,
                            )
                          }
                          placeholder="2020"
                          required
                        />
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
              <button
                className={styles.addButton}
                type="button"
                onClick={handleAddEducation}
              >
                <Plus aria-hidden="true" />
                Add qualification
              </button>
            </fieldset>

            <fieldset className={styles.subsection}>
              <legend className={styles.subsectionLegend}>
                <span>
                  <BadgeCheck aria-hidden="true" />
                  Areas of expertise
                </span>
                <span className={styles.requiredText}>Required</span>
              </legend>
              <p className={styles.subsectionDescription}>
                Select all relevant areas, then choose one primary expertise.
              </p>

              {specializationsLoading ? (
                <div className={styles.loadingState} aria-live="polite">
                  <LoaderCircle className={styles.spinner} aria-hidden="true" />
                  Loading expertise areas…
                </div>
              ) : specializations.length > 0 ? (
                <div className={styles.choiceGrid}>
                  {specializations.map((item) => {
                    const checked = selectedSpecIds.includes(item.id);
                    return (
                      <label
                        className={`${styles.choiceCard} ${
                          checked ? styles.choiceCardSelected : ""
                        }`}
                        key={item.id}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleSpecCheckboxToggle(item.id)}
                        />
                        <span>{item.name}</span>
                        <Check className={styles.choiceCheck} aria-hidden="true" />
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.emptyChoiceState}>
                  Expertise areas are unavailable. Refresh the page to try again.
                </div>
              )}

              {selectedSpecIds.length > 0 && (
                <Field
                  id="primary-specialization"
                  label="Primary expertise"
                  hint="Displayed first on the healer’s public profile."
                  required
                  className={styles.primaryExpertise}
                >
                  <select
                    id="primary-specialization"
                    className={styles.input}
                    value={primarySpecId ?? ""}
                    onChange={(event) =>
                      setPrimarySpecId(Number(event.target.value))
                    }
                    required
                  >
                    <option value="" disabled>
                      Choose primary expertise
                    </option>
                    {specializations
                      .filter((item) => selectedSpecIds.includes(item.id))
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
            </fieldset>

            <fieldset className={styles.subsection}>
              <legend className={styles.subsectionLegend}>
                <span>
                  <Video aria-hidden="true" />
                  Consultation modes
                </span>
                <span className={styles.requiredText}>At least one</span>
              </legend>
              <div className={styles.modeGrid}>
                <label
                  className={`${styles.modeCard} ${
                    consultationModes.includes("video")
                      ? styles.modeCardSelected
                      : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={consultationModes.includes("video")}
                    onChange={() => handleModeToggle("video")}
                  />
                  <Video aria-hidden="true" />
                  <span>
                    <strong>Video session</strong>
                    <small>Face-to-face online consultation</small>
                  </span>
                  <Check className={styles.modeCheck} aria-hidden="true" />
                </label>
                <label
                  className={`${styles.modeCard} ${
                    consultationModes.includes("voice")
                      ? styles.modeCardSelected
                      : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={consultationModes.includes("voice")}
                    onChange={() => handleModeToggle("voice")}
                  />
                  <Mic aria-hidden="true" />
                  <span>
                    <strong>Voice session</strong>
                    <small>Audio-only online consultation</small>
                  </span>
                  <Check className={styles.modeCheck} aria-hidden="true" />
                </label>
              </div>
            </fieldset>
          </section>

          <section className={styles.formSection} id="photo">
            <SectionHeading
              number="03"
              icon={<Camera />}
              title="Profile photo"
              description="A clear, friendly headshot helps healies feel confident before booking."
            />
            <div className={styles.photoUploader}>
              <div className={styles.photoPreview}>
                {photoPreview ? (
                  <Image
                    src={photoPreview}
                    alt="Selected healer profile preview"
                    width={112}
                    height={112}
                    unoptimized
                  />
                ) : (
                  <UserRound aria-hidden="true" />
                )}
              </div>
              <div className={styles.photoContent}>
                <strong>{photoFile ? photoFile.name : "Upload a profile photo"}</strong>
                <p>JPEG, PNG, or WebP. Maximum file size 2 MB.</p>
                <label className={styles.uploadButton} htmlFor="healer-photo">
                  <Camera aria-hidden="true" />
                  {photoFile ? "Replace photo" : "Choose photo"}
                </label>
                <input
                  className={styles.fileInput}
                  id="healer-photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                />
                {photoError && (
                  <p className={styles.inlineError} role="alert">
                    {photoError}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className={styles.formSection} id="availability">
            <SectionHeading
              number="04"
              icon={<CalendarClock />}
              title="First availability"
              description="Set a recurring weekly schedule. It can be refined later from the healer profile."
            />
            <fieldset className={styles.daysFieldset}>
              <legend className={styles.fieldLabel}>Available days</legend>
              <div className={styles.dayGrid}>
                {WEEKDAYS.map((day) => {
                  const active = availDays.includes(day.value);
                  return (
                    <button
                      className={`${styles.dayButton} ${
                        active ? styles.dayButtonSelected : ""
                      }`}
                      key={day.value}
                      type="button"
                      onClick={() => handleDayToggle(day.value)}
                      aria-pressed={active}
                    >
                      {day.name}
                      {active && <Check aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className={styles.fieldGrid}>
              <Field id="availability-start" label="Start time">
                <input
                  id="availability-start"
                  className={styles.input}
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </Field>
              <Field id="availability-end" label="End time">
                <input
                  id="availability-end"
                  className={styles.input}
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              </Field>
              <Field id="availability-mode" label="Session mode">
                <select
                  id="availability-mode"
                  className={styles.input}
                  value={availMode}
                  onChange={(event) =>
                    setAvailMode(event.target.value as "video" | "voice")
                  }
                >
                  {consultationModes.includes("video") && (
                    <option value="video">Video session</option>
                  )}
                  {consultationModes.includes("voice") && (
                    <option value="voice">Voice session</option>
                  )}
                </select>
              </Field>
              <Field id="availability-timezone" label="Timezone">
                <input
                  id="availability-timezone"
                  className={styles.input}
                  type="text"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  placeholder="Asia/Kolkata"
                />
              </Field>
              <Field
                id="availability-location"
                label="Location label"
                className={styles.fieldWide}
              >
                <div className={styles.inputWithIcon}>
                  <MapPin aria-hidden="true" />
                  <input
                    id="availability-location"
                    className={styles.input}
                    type="text"
                    value={locationLabel}
                    onChange={(event) => setLocationLabel(event.target.value)}
                    placeholder="Online via SheHealy"
                  />
                </div>
              </Field>
            </div>
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <div className={styles.sideCard}>
            <div className={styles.progressHeader}>
              <div>
                <span>Profile setup</span>
                <strong>{progress}%</strong>
              </div>
              <span>{completionCount} of 4 sections ready</span>
            </div>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Profile setup progress"
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <nav className={styles.sectionNav} aria-label="Form sections">
              {[
                ["identity", "Identity", UserRound],
                ["professional", "Professional profile", BriefcaseMedical],
                ["photo", "Profile photo", Camera],
                ["availability", "Availability", CalendarClock],
              ].map(([href, label, Icon], index) => (
                <a href={`#${href}`} key={String(href)}>
                  <span
                    className={
                      completedSections[index]
                        ? styles.navStatusComplete
                        : styles.navStatus
                    }
                  >
                    {completedSections[index] ? (
                      <Check aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <Icon aria-hidden="true" />
                  <span>{String(label)}</span>
                </a>
              ))}
            </nav>
          </div>

          <div className={`${styles.sideCard} ${styles.publishCard}`}>
            <div className={styles.publishIcon}>
              <ShieldCheck aria-hidden="true" />
            </div>
            <div>
              <h2>Verification status</h2>
              <p>
                Choose whether this healer is published immediately or added to the
                review queue.
              </p>
            </div>
            <label className={styles.switchRow}>
              <span>
                <strong>Auto-approve</strong>
                <small>
                  {autoApprove ? "Publishes immediately" : "Requires admin review"}
                </small>
              </span>
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(event) => setAutoApprove(event.target.checked)}
              />
              <span className={styles.switch} aria-hidden="true">
                <span />
              </span>
            </label>
          </div>

          <div className={styles.actionCard}>
            <button
              className={styles.primaryButton}
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <LoaderCircle className={styles.spinner} aria-hidden="true" />
                  Creating account…
                </>
              ) : (
                <>
                  Create healer account
                  <ArrowLeft className={styles.arrowForward} aria-hidden="true" />
                </>
              )}
            </button>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={() => router.push("/admin?workspace=healers")}
              disabled={loading}
            >
              Cancel
            </button>
            <p>
              A secure temporary password will be generated after creation.
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
