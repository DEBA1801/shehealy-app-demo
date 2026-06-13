type ConsultationSaveActionInput = {
  appointmentStatus: string;
  saving: boolean;
  saveState: "idle" | "saved";
};

export function getConsultationPrimarySubmitLabel(
  params: ConsultationSaveActionInput,
): string {
  if (params.saving) {
    return "Saving...";
  }

  if (params.saveState === "saved") {
    return "Saved";
  }

  if (params.appointmentStatus === "confirmed") {
    return "Save and mark complete";
  }

  return "Save notes";
}
