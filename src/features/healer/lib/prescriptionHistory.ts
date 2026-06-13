export type PrescriptionHistoryListEntry = {
  id: string;
  appointment_id: string;
  starts_at: string | null;
  prescription_text: string | null;
  presenting_concern: string | null;
  clinical_observations: string | null;
  care_plan: string | null;
  additional_notes: string | null;
  follow_up_at: string | null;
  updated_at: string;
};

export function getPrescriptionHistoryDisplayTimestamp(
  entry: PrescriptionHistoryListEntry,
): string | null {
  return entry.updated_at || entry.starts_at;
}
