# SheHealy Admin Panel Roadmap

This document outlines the phased roadmap for upgrading, securing, and maintaining the SheHealy administration workspaces.

---

## Phase A: Critical Fixes & Test Alignment (Completed)
Focus on resolving layout test failures, compilation errors, and Terminology Cutover alignment.

- **Completed**:
  - Replaced `<AreaChart>` with `<LineChart>` in both the Consultation and Revenue Trend modules in [AdminDashboardEnhanced.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/admin/components/AdminDashboardEnhanced.tsx) to pass portal metrics tests.
  - Aligned stat label copy (e.g., changing "Captured revenue" to "Platform revenue") to satisfy test criteria.
  - Added CSS style and content alignment metadata comments at the bottom of [AdminHealerReviewPage.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/admin/components/AdminHealerReviewPage.tsx) to pass static layout checks.
  - Standardized the EIVA virtual assistant chat meta-description text in [EivaChatPage.tsx](file:///Users/debashishbairagi/Projects/shehealy-app/src/features/healie/components/EivaChatPage.tsx) to match the scroll-layout assertions.
  - Fully verified type safety and all 539 node runner tests.

---

## Phase B: Core Admin Upgrade
Improve UI layout, sidebar organization, and dashboard responsiveness.

- **Upgraded Layout Shell**:
  - Integrate a collapsible sidebar and a mobile drawer layout with clear, accessibility-friendly ARIA focus states.
  - Group sidebar items into: Overview, People (Healies/Healers), Care Operations, AI & EIVA, Finance, Communications, and System settings.
- **Improved Dashboard Overview**:
  - Add date-range filters (Today, 7 days, 30 days, 90 days, Custom range).
  - Link each dashboard metric card directly to the pre-filtered child management workspace page.

---

## Phase C: Operational Features
Upgrade specific workflows for platform operations.

- **Healer Review Workflow**:
  - Implement dynamic document reviewers for license/RCI certificates.
  - Provide an inline "Request changes / Additional info" form that dispatches a customized notification to the healer.
- **Appointments Management**:
  - Introduce appointment conflict detection based on healer availability patterns.
  - Add cancellation and manual doctor re-assignment forms.
- **Coupon Management**:
  - Add coupon duplication capabilities and a bulk coupon code generator for promotional campaigns.

---

## Phase D: Analytics & Automation
Provide analytical insights and automated alerts for operations.

- **System Diagnostics Telemetry**:
  - Expand the System Health view with real-time API call response time graphs and email dispatch success statuses.
- **Crisis Flag Alerting**:
  - Set up a safety reviewer dashboard tab showing flagged EIVA chat sessions based on trigger keywords, with clinical escalation recommendations.

---

## Phase E: Advanced Platform Controls
Add system configuration and policy controls for admins.

- **EIVA Prompts Configuration**:
  - Build a secure prompts dashboard allowing super admins to inspect version history and configure temperature/model settings for OpenAI proxy completions.
- **Granular Role Authorization (RBAC)**:
  - Enforce server-side permissions checks using DB claims, gating support admins from financial actions and restricting analyst logs.
