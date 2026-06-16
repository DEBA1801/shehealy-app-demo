export type HealieNavItem = {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "consultations"
    | "activity"
    | "healers"
    | "profile"
    | "checkin"
    | "reports"
    | "chats";
};

export const healiePrimaryNavItems: HealieNavItem[] = [
  { href: "/healie", label: "Dashboard", icon: "dashboard" },
  {
    href: "/healie/consultations",
    label: "Consultations",
    icon: "consultations",
  },
  { href: "/healie/activity", label: "Activity", icon: "activity" },
  { href: "/healie/healers", label: "Healers", icon: "healers" },
  { href: "/healie/profile", label: "Profile", icon: "profile" },
];

export const healieCheckInNavItems: HealieNavItem[] = [
  { href: "/eiva-session", label: "Start check-in", icon: "checkin" },
  { href: "/healie/reports", label: "Reports", icon: "reports" },
  { href: "/healie/chats", label: "Chats", icon: "chats" },
];

