export type AdminNavItem = {
  href: string;
  label: string;
  icon: 'overview' | 'doctors' | 'patients' | 'appointments' | 'email' | 'cases' | 'notifications' | 'team' | 'settings' | 'help';
};

export const adminPrimaryNavItems: AdminNavItem[] = [
  { href: '/admin', label: 'Overview', icon: 'overview' },
  { href: '/admin/doctors', label: 'Doctors', icon: 'doctors' },
  { href: '/admin/patients', label: 'Patients', icon: 'patients' },
  { href: '/admin/appointments', label: 'Appointments', icon: 'appointments' },
  { href: '/admin/email', label: 'Email', icon: 'email' },
  { href: '/admin/cases', label: 'Cases', icon: 'cases' },
  { href: '/admin/notifications', label: 'Notifications', icon: 'notifications' },
  { href: '/admin/team', label: 'Team', icon: 'team' },
];

export const adminUtilityNavItems: AdminNavItem[] = [
  { href: '/admin/settings', label: 'Settings', icon: 'settings' },
  { href: '/admin/help', label: 'Help', icon: 'help' },
];
