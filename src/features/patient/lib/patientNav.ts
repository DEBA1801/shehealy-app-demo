export type PatientNavItem = {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "consultations"
    | "activity"
    | "doctors"
    | "profile"
    | "checkin"
    | "reports"
    | "chats";
};

export const patientPrimaryNavItems: PatientNavItem[] = [
  { href: "/patient", label: "Dashboard", icon: "dashboard" },
  {
    href: "/patient/consultations",
    label: "Consultations",
    icon: "consultations",
  },
  { href: "/patient/activity", label: "Activity", icon: "activity" },
  { href: "/patient/doctors", label: "Doctors", icon: "doctors" },
  { href: "/patient/profile", label: "Profile", icon: "profile" },
];

export const patientCheckInNavItems: PatientNavItem[] = [
  { href: "/eiva-session", label: "Start check-in", icon: "checkin" },
  { href: "/patient/reports", label: "Reports", icon: "reports" },
  { href: "/patient/chats", label: "Chats", icon: "chats" },
];
