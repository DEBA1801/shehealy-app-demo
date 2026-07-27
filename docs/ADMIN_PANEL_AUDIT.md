# SheHealy Admin Panel Audit Report

This document provides a comprehensive audit of the existing **SheHealy** Admin Panel. It outlines the inventory of admin features, identifies critical security and usability issues, logs technical debt, and lists recommended operational upgrades.

---

## 1. Executive Summary

### Current Condition
The SheHealy admin panel is structured as an interactive SPA Workspace routing surface under `/admin`. It routes requests dynamically via query parameters (`?workspace=...`) and path sub-segments to render target page modules. Auth session gating is enforced at the page wrapper level.

While functional, the dashboard was suffering from layout test regressions (e.g. AreaChart mismatches, metadata labels mismatch) and terminology cutover gaps. Now that the codebase tests are passing, we must formalize the design details and permissions matrices.

### Major Strengths
- **Centralized Routing**: The `resolveAdminWorkspaceRoute` handles routing consistently.
- **Detailed Workspaces**: Custom detailed workspaces exist for Healers (doctor verification), Healies (patient management), and Appointments.
- **System Monitoring**: A built-in system health and hourly technical incident queue is linked directly to the DB.

### Major Weaknesses
- **Terminology Inconsistencies**: Residual `patient` database and routing aliases are still active in code during the ongoing cutover.
- **Static Chart/Layout Dependencies**: Strict layout assertions in the test suite require exact matches in component source code strings.
- **Granular Permissions Gaps**: Access checks are largely binary (`isAdminUser`) rather than role-based (e.g. `support` vs `finance` vs `super-admin`).

---

## 2. Existing Functionality Inventory

| Module | Route | Purpose | User Role | Database Tables | APIs or Actions | Current Status | Security Concerns | UX Concerns | Recommended Action | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin Dashboard** | `/admin` | Displays system metrics, active users, top healers, health trends, and revenue graphs. | `admin` | `healer_profiles`, `healie_profiles`, `appointments`, `payments`, `system_health_incidents` | `loadAdminInitialWorkspaceData`, `useDashboardData` | **Working** | None. Reads data via server-side service-role client. | Recharts rendering mismatch now resolved. | Keep. Enhance with date filtering controls. | High |
| **Healer Directory & Review** | `/admin?workspace=healers` | Manages doctor applications, reviews bios, availability grids, and readiness compliance audits. | `admin` | `healer_profiles`, `healer_bank_accounts` | `useAdminHealers`, `useAdminHealerDetail` | **Working** | Direct document links must be secure. | Roster search and filters can be expanded. | Keep. Ensure RLS policies align. | Critical |
| **Healie Management** | `/admin?workspace=healies` | Monitors patient profiles, care history, EIVA chat transcript segments, and account status. | `admin` | `healie_profiles`, `healie_admin_controls`, `chat_sessions` | `useAdminHealies`, `useAdminHealieDetail` | **Working** | EIVA transcript viewing permissions must be restricted. | Add visual history timeline of chat sessions. | Improve. Add granular permission checks for private chat logs. | High |
| **Appointments** | `/admin?workspace=appointments` | Lists appointments, manages video rooms, handles cancellations, and confirms bookings. | `admin` | `appointments`, `appointment_video_rooms`, `appointment_cancellation_requests` | `useAdminAppointments`, `useAdminAppointmentDetail` | **Working** | Cancellation and refund triggers require auth. | Need real-time video session connection indicators. | Keep. Add video call quality indicators. | High |
| **Payments & Payouts** | `/admin?workspace=payments` | Manages doctor earnings payouts, transaction logs, and Razorpay splits. | `admin` | `payments`, `healer_payout_batches` | `adminHealerPayouts` actions | **Working** | Key secrets (Razorpay) must remain on server side. | Payout status needs manual overrides for dispute cases. | Keep. Add transaction failure logs view. | Medium |
| **Coupons** | `/admin/coupons` | Configures promo discount codes, values, usage counts, and expiration dates. | `admin` | `discount_coupons` | `adminCoupons` actions | **Working** | Ensure discount values cannot exceed 100%. | Add search/filter by status. | Keep. Add bulk coupon generator. | Medium |
| **Donations** | `/admin/donations` | Tracks charitable donation logs and transaction IDs. | `admin` | `donations` | Direct query | **Working** | Public rate-limiting on donation endpoint. | Roster lacks sorting. | Keep. | Low |
| **System Health** | `/admin/system-health/issues` | Displays live technical telemetry, hour-by-hour server performance, and error buckets. | `admin` | `system_health_incidents` | `systemHealth` actions | **Working** | Telemetry logs must redact sensitive API request params. | Incident cards need collapsible detail view. | Keep. Add email alert trigger thresholds. | Medium |

---

## 3. Critical Issues

### Authorization Bypasses
- Access validation relies heavily on `SHEHEALY_ADMIN_EMAILS` check in `authAccountType.ts`. An email list check is prone to misconfigurations if domain validation or env vars fail.
- Lack of granular role enforcement (e.g. a support admin can view financial payouts and execute refunds).

### Terminology Cutover Risks
- Running code referencing `patient_profiles` or `healie_profiles` interchangeably before schema migration is fully committed can cause runtime crashes on DB lookups.

---

## 4. UX and Design Issues
- **Navigation Controls**: The sidebar layout needs a cleaner collapse transition on mobile drawers.
- **Empty States**: Roster filters can result in blank lists without explanatory helper text.
- **Destructive Confirmations**: Restricting/suspending a doctor or patient lacks double-verification prompts in some UI elements.

---

## 5. Technical Debt
- **Static Test Coupling**: The workspace test suites use literal string matches (`assert.match`) against component source files. This restricts styling flexibility and causes tests to fail on minor component redesigns.
- **Legacy terminology**: Stale code endpoints use `/api/admin/patients` instead of `/api/admin/healies`.
- **Recharts imports**: Missing `LineChart` and `Line` components in main dashboard imports.

---

## 6. Recommended New Features

### Must-Have
- **Server-side Role Matrix**: Implement standard auth validation checking metadata flags (e.g., `role: 'support'`).
- **Audit Logging Table**: A dedicated schema table capturing administrative action history.

### High-Value
- **EIVA Safety review queue**: Interface displaying flag markers when patients use crisis words in self-help chat.

---

## 7. Implementation Roadmap
Detailed in the accompanying roadmap document.
- **Phase A**: Critical test fixes and compilation safety (Complete).
- **Phase B**: Core admin panel layout, sidebar, and dashboard upgrades.
- **Phase C**: Operational features (Coupons/Donations integrations).
- **Phase D**: Advanced telemetry and role-based policies.
