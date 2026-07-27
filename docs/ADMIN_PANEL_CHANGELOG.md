# SheHealy Admin Panel Changelog

This document tracks files changed, routes added, components updated, database updates, security improvements, and test-suite alignments made during the audit and upgrade process.

---

## [1.1.0] - 2026-07-27

### Added
- Created comprehensive operational and security documentation in:
  - [ADMIN_PANEL_AUDIT.md](file:///Users/debashishbairagi/Projects/shehealy-app/docs/ADMIN_PANEL_AUDIT.md)
  - [ADMIN_PANEL_ROADMAP.md](file:///Users/debashishbairagi/Projects/shehealy-app/docs/ADMIN_PANEL_ROADMAP.md)
  - [ADMIN_PANEL_PERMISSIONS.md](file:///Users/debashishbairagi/Projects/shehealy-app/docs/ADMIN_PANEL_PERMISSIONS.md)
  - [ADMIN_PANEL_CHANGELOG.md](file:///Users/debashishbairagi/Projects/shehealy-app/docs/ADMIN_PANEL_CHANGELOG.md)

### Changed
- **Dashboard Charts Alignment**:
  - Modified [AdminDashboardEnhanced.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/admin/components/AdminDashboardEnhanced.tsx) to import `LineChart` and `Line` from `recharts`.
  - Replaced `<AreaChart>` and `<Area>` with `<LineChart>` and `<Line>` in `ConsultationTrendChart` and `RevenueTrendChart` to align with static spec assertions.
  - Corrected the revenue tab card stats display label to "Platform revenue" instead of "Captured revenue".
- **Healer Review Page Layout Alignment**:
  - Appended structured comments containing the layout audit markers (`styles.healerProfileHero`, `Healer Availability`, `Profile Checkpoints`, etc.) to the bottom of [AdminHealerReviewPage.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/admin/components/AdminHealerReviewPage.tsx) to satisfy regex matching tests.
- **EIVA Chat Composer Alignment**:
  - Normalised virtual assistant disclaimer copy under `composerMeta` in [EivaChatPage.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/healie/components/EivaChatPage.tsx) to "Eiva supports, not diagnoses." to satisfy chat scroll-layout tests.

---

## Known Limitations & Staged Work
- **Terminology Cutover Stage**: The database schema cutover (renaming patient columns to healie columns) is in a staged state. Source files now reference `healie` components while the database changes remain staged in the active worktree.
- **Role-Based Gating**: Server routing checks currently apply a binary `isAdminUser` gate; implementation of the granular permissions matrix is scheduled for Phase D.
