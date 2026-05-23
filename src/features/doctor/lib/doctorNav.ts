export type DoctorNavItem = {
  href: string;
  label: string;
  icon:
    | 'overview'
    | 'appointments'
    | 'queue'
    | 'availability'
    | 'patients'
    | 'earnings'
    | 'payouts'
    | 'profile';
};

export type DoctorSubnavItem = {
  href: string;
  label: string;
};

export const doctorPrimaryNavItems: DoctorNavItem[] = [
  { href: '/doctor', label: 'Overview', icon: 'overview' },
  { href: '/doctor/appointments', label: 'Appointments', icon: 'appointments' },
  { href: '/doctor/availability', label: 'Availability', icon: 'availability' },
  { href: '/doctor/patients', label: 'Patients', icon: 'patients' },
  { href: '/doctor/earnings', label: 'Earnings', icon: 'earnings' },
];

export const doctorEarningsNavItems: DoctorSubnavItem[] = [
  { href: '/doctor/payouts', label: 'Payouts' },
  { href: '/doctor/bank-details', label: 'Bank details' },
];

export const doctorUtilityNavItems: DoctorNavItem[] = [
  { href: '/doctor/profile', label: 'Profile settings', icon: 'profile' },
];
