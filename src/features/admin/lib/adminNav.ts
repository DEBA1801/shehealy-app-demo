export type AdminNavItem = {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "doctors"
    | "patients"
    | "users"
    | "coupons"
    | "appointments"
    | "payments";
};

export type AdminSubnavItem = {
  href: string;
  label: string;
};

export const adminPrimaryNavItems: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin?workspace=healers", label: "Healers", icon: "doctors" },
  { href: "/admin?workspace=patients", label: "Patients", icon: "patients" },
  { href: "/admin?workspace=users", label: "Users", icon: "users" },
  { href: "/admin?workspace=appointments", label: "Appointments", icon: "appointments" },
  { href: "/admin?workspace=payments", label: "Payments", icon: "payments" },
  { href: "/admin/coupons", label: "Coupons", icon: "coupons" },
];

export const adminCouponsNavItems: AdminSubnavItem[] = [
  { href: "/admin/coupons", label: "All coupons" },
  { href: "/admin/coupons/add-new", label: "Add new" },
];
