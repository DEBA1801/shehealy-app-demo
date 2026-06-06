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
  { href: "/healie", label: "Dashboard", icon: "dashboard" },
  {
    href: "/healie/consultations",
    label: "Consultations",
    icon: "consultations",
  },
  { href: "/healie/activity", label: "Activity", icon: "activity" },
  { href: "/healie/doctors", label: "Doctors", icon: "doctors" },
  { href: "/healie/profile", label: "Profile", icon: "profile" },
];

export const patientCheckInNavItems: PatientNavItem[] = [
  { href: "/eiva-session", label: "Start check-in", icon: "checkin" },
  { href: "/healie/reports", label: "Reports", icon: "reports" },
  { href: "/healie/chats", label: "Chats", icon: "chats" },
];
