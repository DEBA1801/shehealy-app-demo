"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import portalStyles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import detailStyles from "@/src/features/doctor/components/DoctorConsultationDetailPage.module.css";
import pageStyles from "@/src/features/doctor/components/DoctorPrescriptionHistoryPage.module.css";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import {
  parsePrescriptionMedicationRows,
  type PrescriptionMedicationRow,
} from "@/src/features/doctor/lib/prescriptions";
import type { DoctorConsultationDetail } from "@/src/features/doctor/lib/doctorPortal";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

type DoctorConsultationResponse = DoctorConsultationDetail | { error: string };

type DoctorPrescriptionHistoryPageProps = {
  appointmentId: string;
  prescriptionId: string;
};

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatPrescriptionCountLabel(rows: PrescriptionMedicationRow[]): string {
  const count = rows.filter((row) => row.medicine.trim()).length;

  if (count === 0) {
    return "Care guidance";
  }

  return `${count} medication${count > 1 ? "s" : ""}`;
}

export default function DoctorPrescriptionHistoryPage(
  params: DoctorPrescriptionHistoryPageProps,
) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DoctorConsultationDetail | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError(null);

      try {
        const data = (await clientAuthedFetchJson(
          `/api/doctor/appointments/${params.appointmentId}`,
          {
            onMissingSession: () => {
              window.location.href = `/auth?type=doctor&next=${encodeURIComponent(
                `/doctor/consultations/${params.appointmentId}/prescriptions/${params.prescriptionId}`,
              )}`;
            },
            defaultErrorMessage: "Failed to load prescription history.",
          },
        )) as DoctorConsultationResponse;

        if (!active) {
          return;
        }

        if ("error" in data) {
          throw new Error(data.error);
        }

        setDetail(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the prescription.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();

    return () => {
      active = false;
    };
  }, [params.appointmentId, params.prescriptionId]);

  const prescription = useMemo(
    () =>
      detail?.prescription_history.find(
        (entry) => entry.id === params.prescriptionId,
      ) ?? null,
    [detail, params.prescriptionId],
  );

  const medications = useMemo(
    () =>
      parsePrescriptionMedicationRows(prescription?.prescription_text ?? null),
    [prescription],
  );

  if (loading) {
    return (
      <DoctorPortalLoadingState
        title="Loading prescription"
        body="Preparing the full prescription record and medication view."
        metricCount={0}
        panelCount={1}
      />
    );
  }

  if (error) {
    return (
      <main className={`${detailStyles.page} ${pageStyles.focusedPage}`.trim()}>
        <header className={detailStyles.pageHeader}>
          <div className={detailStyles.headerLead}>
            <button
              type="button"
              className={detailStyles.backButton}
              onClick={() => router.back()}
              aria-label="Go back"
            >
              <svg viewBox="0 0 20 20" focusable="false">
                <path d="M11.75 4.5 6.25 10l5.5 5.5" />
              </svg>
            </button>
            <div>
              <h1 className={detailStyles.pageTitle}>Prescription view</h1>
              <p className={detailStyles.pageBody}>
                We couldn&apos;t load this prescription entry.
              </p>
            </div>
          </div>
        </header>

        <article className={pageStyles.contentCard}>
          <p className={portalStyles.itemTitle}>Prescription unavailable</p>
          <p className={portalStyles.itemMeta}>{error}</p>
          <div className={pageStyles.inlineActions}>
            <Link
              className={portalStyles.secondaryButton}
              href={`/doctor/consultations/${params.appointmentId}`}
            >
              Back to consultation
            </Link>
          </div>
        </article>
      </main>
    );
  }

  if (!detail || !prescription) {
    return (
      <main className={`${detailStyles.page} ${pageStyles.focusedPage}`.trim()}>
        <header className={detailStyles.pageHeader}>
          <div className={detailStyles.headerLead}>
            <button
              type="button"
              className={detailStyles.backButton}
              onClick={() => router.back()}
              aria-label="Go back"
            >
              <svg viewBox="0 0 20 20" focusable="false">
                <path d="M11.75 4.5 6.25 10l5.5 5.5" />
              </svg>
            </button>
            <div>
              <h1 className={detailStyles.pageTitle}>Prescription view</h1>
              <p className={detailStyles.pageBody}>
                This prescription history entry could not be found.
              </p>
            </div>
          </div>
        </header>

        <article className={pageStyles.contentCard}>
          <p className={portalStyles.itemTitle}>History entry not found</p>
          <p className={portalStyles.itemMeta}>
            Try reopening the consultation history and choosing another entry.
          </p>
          <div className={pageStyles.inlineActions}>
            <Link
              className={portalStyles.secondaryButton}
              href={`/doctor/consultations/${params.appointmentId}`}
            >
              Back to consultation
            </Link>
          </div>
        </article>
      </main>
    );
  }

  return (
    <main className={`${detailStyles.page} ${pageStyles.focusedPage}`.trim()}>
      <header className={detailStyles.pageHeader}>
        <div className={detailStyles.headerLead}>
          <button
            type="button"
            className={detailStyles.backButton}
            onClick={() =>
              router.push(`/doctor/consultations/${params.appointmentId}`)
            }
            aria-label="Back to consultation"
          >
            <svg viewBox="0 0 20 20" focusable="false">
              <path d="M11.75 4.5 6.25 10l5.5 5.5" />
            </svg>
          </button>
          <div>
            <h1 className={detailStyles.pageTitle}>Prescription record</h1>
            <p className={detailStyles.pageBody}>
              Full prescription view for appointment #
              {params.appointmentId.slice(0, 8).toUpperCase()}.
            </p>
            <div className={pageStyles.headerMeta}>
              <span className={pageStyles.metaPill}>
                {formatDateTime(prescription.starts_at)}
              </span>
              <span className={pageStyles.metaPill}>
                Updated {formatDateTime(prescription.updated_at)}
              </span>
              <span className={pageStyles.metaPill}>
                {formatPrescriptionCountLabel(medications)}
              </span>
            </div>
          </div>
        </div>
      </header>

      <article className={pageStyles.contentCard}>
        <section className={pageStyles.metaGrid}>
          <div className={pageStyles.metaItem}>
            <p className={pageStyles.metaLabel}>Patient</p>
            <p className={pageStyles.metaValue}>
              {detail.appointment.patient_name}
            </p>
          </div>
          <div className={pageStyles.metaItem}>
            <p className={pageStyles.metaLabel}>Doctor</p>
            <p className={pageStyles.metaValue}>{detail.appointment.doctor_name}</p>
          </div>
          <div className={pageStyles.metaItem}>
            <p className={pageStyles.metaLabel}>Appointment</p>
            <p className={pageStyles.metaValue}>
              #{params.appointmentId.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <div className={pageStyles.metaItem}>
            <p className={pageStyles.metaLabel}>Last updated</p>
            <p className={pageStyles.metaValue}>
              {formatDateTime(prescription.updated_at)}
            </p>
          </div>
        </section>

        <section className={pageStyles.section}>
          <div>
            <p className={portalStyles.kicker}>Context</p>
            <h2 className={portalStyles.sectionTitle}>
              Present concerns and diagnosis
            </h2>
          </div>

          <div className={pageStyles.sectionGrid}>
            <div className={pageStyles.sectionCard}>
              <p className={pageStyles.metaLabel}>Present concerns</p>
              <p className={pageStyles.richText}>
                {prescription.presenting_concern?.trim() ||
                  "No present concerns were attached to this prescription entry."}
              </p>
            </div>
            <div className={pageStyles.sectionCard}>
              <p className={pageStyles.metaLabel}>Diagnosis</p>
              <p className={pageStyles.richText}>
                {prescription.clinical_observations?.trim() ||
                  "No diagnosis notes were attached to this prescription entry."}
              </p>
            </div>
          </div>
        </section>

        <section className={pageStyles.section}>
          <div>
            <p className={portalStyles.kicker}>Prescription</p>
            <h2 className={portalStyles.sectionTitle}>Medication plan</h2>
          </div>

          {medications.length > 0 ? (
            <div className={detailStyles.medicationTable}>
              <div className={detailStyles.medicationHeaderRow}>
                <span>Medicine</span>
                <span>Dosage</span>
                <span>Frequency</span>
                <span>Duration</span>
              </div>

              <div className={detailStyles.medicationRows}>
                {medications.map((row, index) => (
                  <div
                    key={`${row.medicine}-${row.dosage}-${index}`}
                    className={detailStyles.medicationRow}
                  >
                    <span>{row.medicine || "Not specified"}</span>
                    <span>{row.dosage || "Not specified"}</span>
                    <span>{row.frequency || "Not specified"}</span>
                    <span>{row.duration || "Not specified"}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className={portalStyles.sectionBody}>
              No medication rows were included in this prescription entry.
            </p>
          )}
        </section>

        <section className={pageStyles.section}>
          <div>
            <p className={portalStyles.kicker}>Plan</p>
            <h2 className={portalStyles.sectionTitle}>
              Care plan and additional notes
            </h2>
          </div>

          <div className={pageStyles.sectionGrid}>
            <div className={pageStyles.sectionCard}>
              <p className={pageStyles.metaLabel}>Care plan</p>
              <p className={pageStyles.richText}>
                {prescription.care_plan?.trim() ||
                  "No care plan text was attached to this prescription entry."}
              </p>
            </div>
            <div className={pageStyles.sectionCard}>
              <p className={pageStyles.metaLabel}>Additional notes</p>
              <p className={pageStyles.richText}>
                {prescription.additional_notes?.trim() ||
                  "No additional notes were attached to this prescription entry."}
              </p>
            </div>
          </div>
        </section>

        <section className={pageStyles.section}>
          <div>
            <p className={portalStyles.kicker}>Follow-up</p>
            <h2 className={portalStyles.sectionTitle}>Follow-up timeline</h2>
          </div>

          <div className={pageStyles.sectionCard}>
            <p className={pageStyles.metaLabel}>Recommended follow-up</p>
            <p className={pageStyles.richText}>
              {prescription.follow_up_at
                ? formatDateTime(prescription.follow_up_at)
                : "No follow-up timeline was attached to this prescription entry."}
            </p>
          </div>
        </section>
      </article>
    </main>
  );
}
