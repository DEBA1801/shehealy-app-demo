export const HEALER_SERVICE_CHARGE_RATE_BPS = 3000;

export type HealerEarningsSplit = {
  service_charge_rate_bps: number;
  service_charge_subunits: number;
  doctor_share_subunits: number;
  healer_share_subunits: number;
};

export function calculateHealerEarningsSplit(
  amountSubunits: number,
  serviceChargeRateBps = HEALER_SERVICE_CHARGE_RATE_BPS
): HealerEarningsSplit {
  const normalizedAmount = Math.max(0, Math.trunc(amountSubunits));
  const serviceChargeSubunits = Math.round(
    (normalizedAmount * serviceChargeRateBps) / 10000
  );
  const healerShareSubunits = normalizedAmount - serviceChargeSubunits;

  return {
    service_charge_rate_bps: serviceChargeRateBps,
    service_charge_subunits: serviceChargeSubunits,
    doctor_share_subunits: healerShareSubunits,
    healer_share_subunits: healerShareSubunits,
  };
}
