export type HealerNavItem = {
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

export type HealerSubnavItem = {
  href: string;
  label: string;
};

export const healerPrimaryNavItems: HealerNavItem[] = [
  { href: '/healer', label: 'Overview', icon: 'overview' },
  { href: '/healer/appointments', label: 'Appointments', icon: 'appointments' },
  { href: '/healer/availability', label: 'Availability', icon: 'availability' },
  { href: '/healer/patients', label: 'Patients', icon: 'patients' },
  { href: '/healer/earnings', label: 'Earnings', icon: 'earnings' },
];

export const healerEarningsNavItems: HealerSubnavItem[] = [
  { href: '/healer/payouts', label: 'Payouts' },
  { href: '/healer/bank-details', label: 'Bank details' },
];

export const healerUtilityNavItems: HealerNavItem[] = [
  { href: '/healer/profile', label: 'Profile settings', icon: 'profile' },
];
