export const DOCTOR_SERVICE_CHARGE_RATE_BPS = 3000;

export type DoctorEarningsSplit = {
  service_charge_rate_bps: number;
  service_charge_subunits: number;
  doctor_share_subunits: number;
};

export function calculateDoctorEarningsSplit(
  amountSubunits: number,
  serviceChargeRateBps = DOCTOR_SERVICE_CHARGE_RATE_BPS
): DoctorEarningsSplit {
  const normalizedAmount = Math.max(0, Math.trunc(amountSubunits));
  const serviceChargeSubunits = Math.round(
    (normalizedAmount * serviceChargeRateBps) / 10000
  );

  return {
    service_charge_rate_bps: serviceChargeRateBps,
    service_charge_subunits: serviceChargeSubunits,
    doctor_share_subunits: normalizedAmount - serviceChargeSubunits,
  };
}
