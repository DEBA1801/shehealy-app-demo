import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';

export type PatientAccessStatus = 'active' | 'suspended';
export type PatientSupportToggleStatus = 'active' | 'paused';
export type PatientDuplicateStatus = 'clear' | 'flagged';
export type PatientOutreachStatus =
  | 'new'
  | 'under_review'
  | 'contact_attempted'
  | 'resolved';
export type PatientRiskStatus = 'normal' | 'flagged';

export type PatientAdminControlsRecord = {
  patient_user_id: string;
  access_status: PatientAccessStatus;
  access_reason: string | null;
  access_updated_at: string | null;
  access_updated_by: string | null;
  duplicate_status: PatientDuplicateStatus;
  duplicate_reason: string | null;
  duplicate_updated_at: string | null;
  duplicate_updated_by: string | null;
  bookings_status: PatientSupportToggleStatus;
  bookings_reason: string | null;
  bookings_updated_at: string | null;
  bookings_updated_by: string | null;
  chat_status: PatientSupportToggleStatus;
  chat_reason: string | null;
  chat_updated_at: string | null;
  chat_updated_by: string | null;
  manual_review_required: boolean;
  manual_review_reason: string | null;
  manual_review_updated_at: string | null;
  manual_review_updated_by: string | null;
  outreach_status: PatientOutreachStatus;
  outreach_note: string | null;
  outreach_updated_at: string | null;
  outreach_updated_by: string | null;
  risk_status: PatientRiskStatus;
  risk_reason: string | null;
  risk_updated_at: string | null;
  risk_updated_by: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export const DEFAULT_PATIENT_ADMIN_CONTROLS = {
  access_status: 'active',
  access_reason: null,
  access_updated_at: null,
  access_updated_by: null,
  duplicate_status: 'clear',
  duplicate_reason: null,
  duplicate_updated_at: null,
  duplicate_updated_by: null,
  bookings_status: 'active',
  bookings_reason: null,
  bookings_updated_at: null,
  bookings_updated_by: null,
  chat_status: 'active',
  chat_reason: null,
  chat_updated_at: null,
  chat_updated_by: null,
  manual_review_required: false,
  manual_review_reason: null,
  manual_review_updated_at: null,
  manual_review_updated_by: null,
  outreach_status: 'new',
  outreach_note: null,
  outreach_updated_at: null,
  outreach_updated_by: null,
  risk_status: 'normal',
  risk_reason: null,
  risk_updated_at: null,
  risk_updated_by: null,
  created_at: null,
  updated_at: null,
} as const satisfies Omit<PatientAdminControlsRecord, 'patient_user_id'>;

let patientAdminControlsTableAvailable = true;

function isMissingPatientAdminControlsTableError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return (
    combinedMessage.includes("could not find the table 'public.patient_admin_controls'") ||
    combinedMessage.includes('relation "public.patient_admin_controls" does not exist') ||
    combinedMessage.includes('relation "patient_admin_controls" does not exist')
  );
}

export function buildDefaultPatientAdminControls(
  patientUserId: string
): PatientAdminControlsRecord {
  return {
    patient_user_id: patientUserId,
    ...DEFAULT_PATIENT_ADMIN_CONTROLS,
  };
}

export async function getPatientAdminControlsByUserId(
  patientUserId: string
): Promise<PatientAdminControlsRecord | null> {
  if (!patientAdminControlsTableAvailable) {
    return null;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('patient_admin_controls')
        .select(
          'patient_user_id, access_status, access_reason, access_updated_at, access_updated_by, duplicate_status, duplicate_reason, duplicate_updated_at, duplicate_updated_by, bookings_status, bookings_reason, bookings_updated_at, bookings_updated_by, chat_status, chat_reason, chat_updated_at, chat_updated_by, manual_review_required, manual_review_reason, manual_review_updated_at, manual_review_updated_by, outreach_status, outreach_note, outreach_updated_at, outreach_updated_by, risk_status, risk_reason, risk_updated_at, risk_updated_by, created_at, updated_at'
        )
        .eq('patient_user_id', patientUserId)
        .maybeSingle<PatientAdminControlsRecord>())(),
    8000
  );

  if (error) {
    if (isMissingPatientAdminControlsTableError(error)) {
      patientAdminControlsTableAvailable = false;
      return null;
    }

    throw new Error(error.message || 'Failed to load patient admin controls.');
  }

  return data ?? null;
}

export async function getEffectivePatientAdminControls(
  patientUserId: string
): Promise<PatientAdminControlsRecord> {
  return (
    (await getPatientAdminControlsByUserId(patientUserId)) ??
    buildDefaultPatientAdminControls(patientUserId)
  );
}
