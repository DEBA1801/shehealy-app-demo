export type AdminNavItem = {
  href: string;
  label: string;
  icon: "dashboard" | "doctors" | "patients";
};

export const adminPrimaryNavItems: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin?workspace=doctors", label: "Doctors", icon: "doctors" },
  { href: "/admin?workspace=patients", label: "Patients", icon: "patients" },
];
