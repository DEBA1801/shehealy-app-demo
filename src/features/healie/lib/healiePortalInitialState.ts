import type {
  HealieConsultationsIndexData,
  HealieDashboardData,
  HealiePaginatedCollection,
} from "./healiePortal.ts";
import type { AppointmentDetail } from "../../../shared/lib/appointments.ts";
import type { MentalFlowQuestion } from "./mentalFlow.ts";
import type { HealieConsultationGender } from "./healieProfile.ts";

export type InitialHealieMeData = {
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
    consent_version: string | null;
    consent_accepted_at: string | null;
    photo_path: string | null;
    photo_url: string | null;
  } | null;
  consultation_profile?: {
    date_of_birth: string | null;
    gender: HealieConsultationGender | null;
    gender_self_describe: string | null;
    phone_number: string | null;
  } | null;
};

export function hasInitialHealieDashboardData(
  input: HealieDashboardData | null | undefined,
): input is HealieDashboardData {
  return Boolean(input?.profile_complete && input.user?.id && input.counts);
}

export function hasInitialHealieConsultationsData(
  input: HealieConsultationsIndexData | null | undefined,
): input is HealieConsultationsIndexData {
  return Boolean(
    input &&
    Array.isArray(input.upcoming_appointments.items) &&
    Array.isArray(input.past_appointments.items) &&
    typeof input.total_appointments === "number",
  );
}

export function hasInitialHealieMeData(
  input: InitialHealieMeData | null | undefined,
): input is InitialHealieMeData {
  return input?.authenticated === true;
}

export function hasInitialHealieCollectionData<T>(
  input: HealiePaginatedCollection<T> | null | undefined,
): input is HealiePaginatedCollection<T> {
  return Boolean(
    input &&
    Array.isArray(input.items) &&
    typeof input.total === "number" &&
    typeof input.has_more === "boolean" &&
    (typeof input.next_offset === "number" || input.next_offset === null),
  );
}

type PartialAppointmentDetailInput =
  | (Partial<Omit<AppointmentDetail, "appointment" | "healer">> & {
      appointment?: Partial<AppointmentDetail["appointment"]>;
      healer?: Partial<AppointmentDetail["healer"]>;
    })
  | null
  | undefined;

export function hasInitialHealieConsultationDetailData(
  input: PartialAppointmentDetailInput,
): input is AppointmentDetail {
  return Boolean(input?.appointment?.id && input.healer?.user_id);
}

export type InitialEivaSessionData = {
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

export function hasInitialEivaSessionData(
  input: InitialEivaSessionData | null | undefined,
): input is InitialEivaSessionData {
  return Boolean(
    input?.session.id &&
    typeof input.done === "boolean" &&
    (input.done || input.question?.id),
  );
}
