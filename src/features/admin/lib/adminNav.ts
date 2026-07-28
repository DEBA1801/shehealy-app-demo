export type AdminNavItem = {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "healers"
    | "healies"
    | "users"
    | "coupons"
    | "donations"
    | "appointments"
    | "payments";
};

export type AdminSubnavItem = {
  href: string;
  label: string;
};

export const adminPrimaryNavItems: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin?workspace=healers", label: "Healers", icon: "healers" },
  { href: "/admin?workspace=healies", label: "Healies", icon: "healies" },
  { href: "/admin?workspace=users", label: "Users", icon: "users" },
  { href: "/admin?workspace=appointments", label: "Appointments", icon: "appointments" },
  { href: "/admin?workspace=payments", label: "Payments", icon: "payments" },
  { href: "/admin/donations", label: "Donations", icon: "donations" },
  { href: "/admin/coupons", label: "Coupons", icon: "coupons" },
];

export const adminCouponsNavItems: AdminSubnavItem[] = [
  { href: "/admin/coupons", label: "All coupons" },
  { href: "/admin/coupons/add-new", label: "Add new" },
];

export const adminPaymentsNavItems: AdminSubnavItem[] = [
  { href: "/admin?workspace=payments", label: "Healer payouts" },
  { href: "/admin?workspace=payments-analytics", label: "Analytics" },
];

export type AdminNavGroup = {
  title: string;
  items: AdminNavItem[];
};

export const adminNavGroups: AdminNavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: "dashboard" },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/admin?workspace=healers", label: "Healers", icon: "healers" },
      { href: "/admin?workspace=healies", label: "Healies", icon: "healies" },
      { href: "/admin?workspace=users", label: "Users", icon: "users" },
    ],
  },
  {
    title: "Care Operations",
    items: [
      { href: "/admin?workspace=appointments", label: "Appointments", icon: "appointments" },
    ],
  },
  {
    title: "Finance",
    items: [
      { href: "/admin?workspace=payments", label: "Payments", icon: "payments" },
      { href: "/admin/donations", label: "Donations", icon: "donations" },
      { href: "/admin/coupons", label: "Coupons", icon: "coupons" },
    ],
  },
];

