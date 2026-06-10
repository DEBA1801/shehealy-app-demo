export type PrescriptionMedicationRow = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
};

export function parsePrescriptionMedicationRows(
  value: string | null,
): PrescriptionMedicationRow[] {
  if (!value?.trim()) {
    return [];
  }

  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const normalized = line.replace(/^[-*]\s*/, "");
      let parts = normalized.split("|").map((part) => part.trim());

      if (parts.length < 4) {
        parts = normalized.split(",").map((part) => part.trim());
      }

      if (parts[0]?.toLowerCase() === "medicine") {
        return null;
      }

      if (parts.length >= 4) {
        return {
          medicine: parts[0] ?? "",
          dosage: parts[1] ?? "",
          frequency: parts[2] ?? "",
          duration: parts[3] ?? "",
        };
      }

      return {
        medicine: normalized,
        dosage: "",
        frequency: "",
        duration: "",
      };
    })
    .filter((row): row is PrescriptionMedicationRow => row !== null);
}

export function countPrescriptionMedications(value: string | null): number {
  return parsePrescriptionMedicationRows(value).filter((row) =>
    row.medicine.trim(),
  ).length;
}

export function getPrescriptionPreviewText(params: {
  prescriptionText: string | null;
  carePlan: string | null;
}): string {
  const medications = parsePrescriptionMedicationRows(params.prescriptionText)
    .map((row) =>
      [row.medicine, row.dosage, row.frequency, row.duration]
        .map((value) => value.trim())
        .filter(Boolean)
        .join(" • "),
    )
    .filter(Boolean);

  if (medications.length > 0) {
    return medications.length > 1
      ? `${medications[0]} +${medications.length - 1} more`
      : medications[0];
  }

  const carePlan = params.carePlan?.trim();

  if (!carePlan) {
    return "Open prescription";
  }

  return carePlan.length > 120 ? `${carePlan.slice(0, 117)}...` : carePlan;
}
