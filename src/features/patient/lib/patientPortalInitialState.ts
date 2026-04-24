import type {
  PatientConsultationsIndexData,
  PatientDashboardData,
  PatientPaginatedCollection,
} from './patientPortal.ts';
import type { AppointmentDetail } from '../../../shared/lib/appointments.ts';
import type { MentalFlowQuestion } from './mentalFlow.ts';
import type { PatientConsultationGender } from './patientProfile.ts';

export type InitialPatientMeData = {
  authenticated: true;
  profile_complete: boolean;
  consultation_profile_complete?: boolean;
  user?: {
    id: string;
    email: string | null;
    full_name: string | null;
  };
  profile?: {
    consent_to_ai: boolean;
    consent_to_data_processing: boolean;
    photo_path: string | null;
    photo_url: string | null;
  } | null;
  consultation_profile?: {
    date_of_birth: string | null;
    gender: PatientConsultationGender | null;
    gender_self_describe: string | null;
    phone_number: string | null;
  } | null;
};

export function hasInitialPatientDashboardData(
  input: PatientDashboardData | null | undefined
): input is PatientDashboardData {
  return Boolean(input?.profile_complete && input.user?.id && input.counts);
}

export function hasInitialPatientConsultationsData(
  input: PatientConsultationsIndexData | null | undefined
): input is PatientConsultationsIndexData {
  return Boolean(
    input &&
      Array.isArray(input.upcoming_appointments.items) &&
      Array.isArray(input.past_appointments.items) &&
      typeof input.total_appointments === 'number'
  );
}

export function hasInitialPatientMeData(
  input: InitialPatientMeData | null | undefined
): input is InitialPatientMeData {
  return input?.authenticated === true;
}

export function hasInitialPatientCollectionData<T>(
  input: PatientPaginatedCollection<T> | null | undefined
): input is PatientPaginatedCollection<T> {
  return Boolean(
    input &&
      Array.isArray(input.items) &&
      typeof input.total === 'number' &&
      typeof input.has_more === 'boolean' &&
      (typeof input.next_offset === 'number' || input.next_offset === null)
  );
}

type PartialAppointmentDetailInput =
  | (Partial<Omit<AppointmentDetail, 'appointment' | 'doctor'>> & {
      appointment?: Partial<AppointmentDetail['appointment']>;
      doctor?: Partial<AppointmentDetail['doctor']>;
    })
  | null
  | undefined;

export function hasInitialPatientConsultationDetailData(
  input: PartialAppointmentDetailInput
): input is AppointmentDetail {
  return Boolean(input?.appointment?.id && input.doctor?.user_id);
}

export type InitialSaheliSessionData = {
  session: {
    id: string;
    status: string;
    started_at: string | null;
    last_activity_at: string | null;
    completed_at: string | null;
  };
  done: boolean;
  question: MentalFlowQuestion | null;
};

export function hasInitialSaheliSessionData(
  input: InitialSaheliSessionData | null | undefined
): input is InitialSaheliSessionData {
  return Boolean(
    input?.session.id &&
      typeof input.done === 'boolean' &&
      (input.done || input.question?.id)
  );
}
