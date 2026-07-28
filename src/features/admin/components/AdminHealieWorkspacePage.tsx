"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Phone,
  Calendar,
  ShieldAlert,
  FileText,
  History,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  CalendarRange,
  ChevronRight,
  Inbox,
  Clock,
  Sparkles,
  Lock,
  Search,
  Eye,
  RotateCcw,
  Plus,
  Send,
  Loader2,
  AlertCircle
} from "lucide-react";

import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { useAdminHealieDetail } from "@/src/features/admin/hooks/useAdminHealieDetail";
import type { AdminHealieMutationAction } from "@/src/features/admin/lib/adminHealies";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminHealers";
import type { HealieOutreachStatus } from "@/src/features/healie/lib/healieAdminControls";
import { hasPendingHealieCancellationRequest } from "@/src/shared/lib/appointmentCancellation";

type AdminHealieWorkspacePageProps = {
  healieUserId: string;
};

type DetailSection =
  | "overview"
  | "consultations"
  | "safety"
  | "notes"
  | "audit";

type ModalActionTarget =
  | {
      kind: "healie";
      action: AdminHealieMutationAction;
    }
  | {
      kind: "appointment";
      action: "cancel_appointment";
      appointmentId: string;
    }
  | {
      kind: "notification";
      action: "retry_notification";
      notificationId: string;
    }
  | {
      kind: "delete_user";
      action: "delete_user";
    };

type HealieControlAction = Extract<
  ModalActionTarget,
  { kind: "healie" }
>["action"];

type ActionConfig = {
  title: string;
  helper: string;
  submitLabel: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  requiresReason: boolean;
  tone: "default" | "danger";
};

const detailSectionLabels: Array<{
  id: DetailSection;
  label: string;
  helper: string;
}> = [
  {
    id: "overview",
    label: "Overview",
    helper: "Basic profile details",
  },
  {
    id: "consultations",
    label: "Consultations",
    helper: "Booking history & actions",
  },
  {
    id: "safety",
    label: "Safety",
    helper: "Healie risk signals",
  },
  {
    id: "notes",
    label: "Notes",
    helper: "Internal Staff notes",
  },
  {
    id: "audit",
    label: "Audit",
    helper: "Recent admin actions",
  },
];

function getInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());

  return parts.join("") || "PT";
}

function formatActivity(value: string | null | undefined): string {
  if (!value) {
    return "No recent activity";
  }

  return formatAdminDateTime(value);
}

function getSafetyLabel(params: {
  riskStatus: "normal" | "flagged";
  manualReviewRequired: boolean;
}): string {
  if (params.riskStatus === "flagged") {
    return "Urgent review";
  }

  if (params.manualReviewRequired) {
    return "Manual review";
  }

  return "Clear";
}

function getActionConfig(target: ModalActionTarget): ActionConfig {
  switch (target.action) {
    case "suspend_access":
      return {
        title: "Pause Healie access",
        helper:
          "This will block the healie from entering the healie workspace until access is restored.",
        submitLabel: "Pause access",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Document the abuse, fraud, safety, or operational reason for pausing access.",
        requiresReason: true,
        tone: "danger",
      };
    case "restore_access":
      return {
        title: "Restore Healie access",
        helper: "This will let the healie use the healie workspace again.",
        submitLabel: "Restore access",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why access is being restored.",
        requiresReason: true,
        tone: "default",
      };
    case "pause_bookings":
      return {
        title: "Pause new bookings",
        helper:
          "This will stop the healie from booking new consultations until bookings are resumed.",
        submitLabel: "Pause bookings",
        reasonLabel: "Required reason",
        reasonPlaceholder: "Explain why new bookings need to be paused.",
        requiresReason: true,
        tone: "default",
      };
    case "resume_bookings":
      return {
        title: "Resume new bookings",
        helper: "This will allow the healie to book consultations again.",
        submitLabel: "Resume bookings",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why bookings are being re-enabled.",
        requiresReason: true,
        tone: "default",
      };
    case "pause_chat":
      return {
        title: "Pause Eiva chat",
        helper: "This will stop new Eiva chat activity until chat is resumed.",
        submitLabel: "Pause Eiva",
        reasonLabel: "Required reason",
        reasonPlaceholder: "Explain why Eiva access is being paused.",
        requiresReason: true,
        tone: "default",
      };
    case "resume_chat":
      return {
        title: "Resume Eiva chat",
        helper: "This will allow the healie to continue Eiva chat again.",
        submitLabel: "Resume Eiva",
        reasonLabel: "Restore note",
        reasonPlaceholder: "Explain why Eiva access is being restored.",
        requiresReason: true,
        tone: "default",
      };
    case "require_manual_review":
      return {
        title: "Require manual review",
        helper:
          "This adds a support hold so bookings and Eiva chat wait for care-team review.",
        submitLabel: "Require review",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Explain why this healie needs manual review before the next step.",
        requiresReason: true,
        tone: "default",
      };
    case "clear_manual_review":
      return {
        title: "Clear manual review hold",
        helper:
          "This removes the current manual-review hold from the healie account.",
        submitLabel: "Clear review hold",
        reasonLabel: "Clear note",
        reasonPlaceholder:
          "Explain why the manual-review hold is being cleared.",
        requiresReason: true,
        tone: "default",
      };
    case "flag_risk":
      return {
        title: "Open urgent safety review",
        helper:
          "This flags the healie for urgent review, updates the safety case, and alerts admin recipients.",
        submitLabel: "Flag urgent review",
        reasonLabel: "Required summary",
        reasonPlaceholder:
          "Summarize the risk concern, trigger, and why urgent review is needed.",
        requiresReason: true,
        tone: "danger",
      };
    case "resolve_risk":
      return {
        title: "Resolve safety review",
        helper:
          "This marks the current safety concern as resolved and closes the healie risk case.",
        submitLabel: "Resolve review",
        reasonLabel: "Resolution note",
        reasonPlaceholder:
          "Document the outreach outcome or reason the review is resolved.",
        requiresReason: true,
        tone: "default",
      };
    case "flag_duplicate":
      return {
        title: "Flag duplicate account",
        helper:
          "Use this when multiple healie accounts appear to represent the same person.",
        submitLabel: "Flag duplicate",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Explain what duplicate pattern was found and what follow-up is needed.",
        requiresReason: true,
        tone: "default",
      };
    case "clear_duplicate":
      return {
        title: "Clear duplicate flag",
        helper:
          "Remove the duplicate-account warning from this healie record.",
        submitLabel: "Clear duplicate flag",
        reasonLabel: "Clear note",
        reasonPlaceholder: "Explain why the duplicate flag is being cleared.",
        requiresReason: true,
        tone: "default",
      };
    case "cancel_appointment":
      return {
        title: "Cancel consultation",
        helper:
          "This is the final admin cancellation step. Use it after reviewing any healie request, payment handling, and refund impact.",
        submitLabel: "Approve and cancel",
        reasonLabel: "Required reason",
        reasonPlaceholder:
          "Document the refund, payment, or operational reason for approving this cancellation.",
        requiresReason: true,
        tone: "danger",
      };
    case "retry_notification":
      return {
        title: "Retry healie notification",
        helper:
          "This replays the selected email notification if the recipient is not actively suppressed.",
        submitLabel: "Retry notification",
        reasonLabel: "Optional note",
        reasonPlaceholder: "Optional context for the retry audit trail.",
        requiresReason: false,
        tone: "default",
      };
    default:
      return {
        title: "Update healie record",
        helper: "Save this healie-support action.",
        submitLabel: "Save",
        reasonLabel: "Reason",
        reasonPlaceholder: "Add context for this admin action.",
        requiresReason: false,
        tone: "default",
      };
  }
}

function HealieDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" aria-hidden="true">
      {/* Hero Skeleton */}
      <div className="h-36 bg-[#1a1326]/60 border border-[#3e344e]/30 rounded-2xl p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="w-20 h-20 bg-white/[0.04] rounded-2xl" />
          <div className="flex flex-col gap-2.5">
            <div className="h-6 w-48 bg-white/[0.04] rounded-md" />
            <div className="h-4 w-32 bg-white/[0.04] rounded-md" />
          </div>
        </div>
        <div className="flex gap-4 w-full lg:w-auto">
          <div className="flex-1 lg:w-40 h-16 bg-white/[0.04] rounded-xl" />
          <div className="flex-1 lg:w-40 h-16 bg-white/[0.04] rounded-xl" />
        </div>
      </div>

      {/* Tabs Skeleton */}
      <div className="h-14 bg-[#171122]/80 border border-[#3c314d]/50 rounded-xl" />

      {/* Content Columns Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="h-72 bg-[#1a1326]/60 border border-[#3e344e]/30 rounded-2xl" />
        <div className="h-72 bg-[#1a1326]/60 border border-[#3e344e]/30 rounded-2xl" />
        <div className="h-72 bg-[#1a1326]/60 border border-[#3e344e]/30 rounded-2xl" />
      </div>
    </div>
  );
}

export default function AdminHealieWorkspacePage({
  healieUserId,
}: AdminHealieWorkspacePageProps) {
  const router = useRouter();
  const detailState = useAdminHealieDetail(healieUserId);
  const selectedHealie = detailState.detail?.healie ?? null;
  const [activeSection, setActiveSection] = useState<DetailSection>("overview");
  const [pendingModalTarget, setPendingModalTarget] =
    useState<ModalActionTarget | null>(null);
  const [modalReason, setModalReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [outreachStatus, setOutreachStatus] =
    useState<HealieOutreachStatus>("new");
  const [outreachNote, setOutreachNote] = useState("");

  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedHealie) {
      return;
    }

    setOutreachStatus(selectedHealie.controls.outreach_status);
    setOutreachNote(selectedHealie.controls.outreach_note ?? "");
  }, [selectedHealie]);

  async function handleActionSubmit() {
    if (!pendingModalTarget) {
      return;
    }

    const config = getActionConfig(pendingModalTarget);
    const trimmedReason = modalReason.trim();

    if (config.requiresReason && !trimmedReason) {
      setModalError("Add a reason before saving this action.");
      return;
    }

    setModalError(null);

    try {
      if (pendingModalTarget.kind === "appointment") {
        await detailState.runAction({
          action: "cancel_appointment",
          reason: trimmedReason,
          appointmentId: pendingModalTarget.appointmentId,
        });
      } else if (pendingModalTarget.kind === "notification") {
        await detailState.runAction({
          action: "retry_notification",
          reason: trimmedReason,
          notificationId: pendingModalTarget.notificationId,
        });
      } else if (pendingModalTarget.kind === "delete_user") {
        const healieToDelete = selectedHealie;

        if (!healieToDelete) {
          throw new Error("Healie record is unavailable.");
        }

        await detailState.deleteUser({
          fullName: healieToDelete.full_name,
          email: healieToDelete.email,
          phoneNumber: healieToDelete.phone_number,
        });
        router.push("/admin?workspace=healies");
        return;
      } else {
        await detailState.runAction({
          action: pendingModalTarget.action,
          reason: trimmedReason,
        });
      }

      setPendingModalTarget(null);
      setModalReason("");
      setModalError(null);
    } catch (caughtError) {
      setModalError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving this action.",
      );
    }
  }

  async function handleOutreachSave() {
    await detailState.runAction({
      action: "update_outreach_status",
      outreachStatus,
      reason: outreachNote.trim() || null,
    });
  }

  async function handleAddNoteSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) {
      setNoteError("Add a note before saving.");
      return;
    }

    setNoteSaving(true);
    setNoteError(null);

    try {
      await detailState.addNote(trimmed);
      setNoteText("");
    } catch (caughtError) {
      setNoteError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving the note."
      );
    } finally {
      setNoteSaving(false);
    }
  }

  if (detailState.loading && !selectedHealie) {
    return <HealieDetailSkeleton />;
  }

  if (!selectedHealie) {
    return (
      <section className="flex flex-col items-center justify-center p-12 text-center rounded-2xl bg-[#1a1326]/60 border border-[#3e344e]/40 shadow-xl max-w-2xl mx-auto my-12">
        <AlertCircle className="w-12 h-12 text-amber-400/80 mb-4 animate-pulse" />
        <p className="text-xs font-semibold tracking-wider uppercase text-[#c9aef7] mb-1">
          Healie workspace
        </p>
        <h3 className="text-xl font-semibold text-white mb-2">
          Loading healie workspace
        </h3>
        <p className="text-sm text-[#a8a3b3] max-w-md">
          {detailState.error ??
            "Pulling together the healie record, support controls, and audit history."}
        </p>
      </section>
    );
  }

  const overviewControlRows: Array<{
    label: string;
    description: string;
    enabled: boolean;
    action: HealieControlAction;
  }> = [
    {
      label: "Allow Healie access",
      description:
        selectedHealie.controls.access_status === "suspended"
          ? "Healie access is paused until support restores it."
          : "Healie can sign in and use the healie workspace.",
      enabled: selectedHealie.controls.access_status !== "suspended",
      action:
        selectedHealie.controls.access_status === "suspended"
          ? "restore_access"
          : "suspend_access",
    },
    {
      label: "Allow bookings",
      description:
        selectedHealie.controls.bookings_status === "paused"
          ? "New bookings are paused until support resumes them."
          : "Healie can book new consultations.",
      enabled: selectedHealie.controls.bookings_status !== "paused",
      action:
        selectedHealie.controls.bookings_status === "paused"
          ? "resume_bookings"
          : "pause_bookings",
    },
    {
      label: "Allow Eiva chat",
      description:
        selectedHealie.controls.chat_status === "paused"
          ? "Eiva chat is paused until support resumes it."
          : "Healie can continue Eiva chat.",
      enabled: selectedHealie.controls.chat_status !== "paused",
      action:
        selectedHealie.controls.chat_status === "paused"
          ? "resume_chat"
          : "pause_chat",
    },
    {
      label: "Require manual review",
      description: selectedHealie.controls.manual_review_required
        ? "Bookings and chat are held for care-team review."
        : "No manual review hold is active.",
      enabled: selectedHealie.controls.manual_review_required,
      action: selectedHealie.controls.manual_review_required
        ? "clear_manual_review"
        : "require_manual_review",
    },
    {
      label: "Flag duplicate account",
      description:
        selectedHealie.controls.duplicate_status === "flagged"
          ? "This account is flagged for duplicate follow-up."
          : "No duplicate-account review is active.",
      enabled: selectedHealie.controls.duplicate_status === "flagged",
      action:
        selectedHealie.controls.duplicate_status === "flagged"
          ? "clear_duplicate"
          : "flag_duplicate",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Hero Workspace Header */}
      <section className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 p-6 rounded-2xl bg-gradient-to-r from-[#21192e] to-[#171122] border border-[#3c314d]/60 shadow-xl relative overflow-hidden">
        {/* Subtle glow layers */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#ae87ef]/5 rounded-full blur-3xl -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#efbfd9]/5 rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 w-full lg:w-auto">
          {/* Avatar Wrap */}
          <div className="relative shrink-0">
            {selectedHealie.photo_url ? (
              <img
                src={selectedHealie.photo_url}
                alt={selectedHealie.full_name}
                className="w-20 h-20 rounded-2xl object-cover ring-2 ring-[#ae87ef]/40 shadow-md"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#ae87ef]/20 to-[#efbfd9]/10 flex items-center justify-center border border-[#ae87ef]/30 shadow-md">
                <span className="text-2xl font-semibold text-[#c9aef7]">
                  {getInitials(selectedHealie.full_name)}
                </span>
              </div>
            )}
            <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#171122] ${
              selectedHealie.controls.access_status === "suspended" ? "bg-rose-500" : "bg-emerald-500"
            }`} />
          </div>

          {/* User Information */}
          <div className="flex flex-col text-center sm:text-left gap-1.5">
            <div className="flex justify-center sm:justify-start">
              <span className="text-[10px] font-medium tracking-wider uppercase text-[#c9aef7] bg-[#ae87ef]/10 px-2.5 py-0.5 rounded-full border border-[#ae87ef]/20">
                Healie Workspace
              </span>
            </div>
            <h2 className="text-2xl font-semibold text-white tracking-tight mt-0.5">
              {selectedHealie.full_name}
            </h2>
            <p className="text-xs text-[#a8a3b3] flex flex-wrap justify-center sm:justify-start items-center gap-x-2.5 gap-y-1">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#6a6279]" />
                {selectedHealie.email ?? "Email unavailable"}
              </span>
              {selectedHealie.age !== null && (
                <>
                  <span className="text-[#6a6279]">•</span>
                  <span>{selectedHealie.age} years</span>
                </>
              )}
              {selectedHealie.gender_label && (
                <>
                  <span className="text-[#6a6279]">•</span>
                  <span>{selectedHealie.gender_label}</span>
                </>
              )}
            </p>

            {/* Micro pills */}
            <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 mt-1">
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-medium border ${
                selectedHealie.controls.access_status === "suspended"
                  ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                  : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              }`}>
                {selectedHealie.controls.access_status === "suspended" ? "Access paused" : "Active"}
              </span>
              
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-medium border ${
                selectedHealie.controls.risk_status === "flagged"
                  ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                  : selectedHealie.controls.manual_review_required
                    ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              }`}>
                {getSafetyLabel({
                  riskStatus: selectedHealie.controls.risk_status,
                  manualReviewRequired: selectedHealie.controls.manual_review_required,
                })}
              </span>

              {selectedHealie.controls.duplicate_status === "flagged" && (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full font-medium bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  Duplicate flagged
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stats Display */}
        <div className="flex sm:flex-row gap-4 w-full lg:w-auto lg:self-stretch justify-between items-stretch">
          <div className="flex-1 lg:w-44 bg-white/[0.02] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
            <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Last Activity</span>
            <p className="text-xs font-semibold text-white mt-1">
              {formatActivity(selectedHealie.last_activity_at)}
            </p>
          </div>
          <div className="flex-1 lg:w-44 bg-white/[0.02] border border-white/[0.06] rounded-xl p-3.5 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
            <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Outreach Status</span>
            <p className="text-xs font-semibold text-[#c9aef7] mt-1 capitalize">
              {selectedHealie.controls.outreach_status.replace(/_/g, " ")}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#171122]/90 border border-[#3c314d]/50 rounded-xl">
        {detailSectionLabels.map((section) => {
          const Icon = {
            overview: User,
            consultations: CalendarRange,
            safety: ShieldAlert,
            notes: FileText,
            audit: History
          }[section.id];

          return (
            <button
              key={section.id}
              type="button"
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                activeSection === section.id
                  ? "bg-[#ae87ef]/15 border border-[#ae87ef]/35 text-[#c9aef7] shadow-inner"
                  : "text-[#a8a3b3] border border-transparent hover:text-white hover:bg-white/[0.03]"
              }`}
              onClick={() => setActiveSection(section.id)}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{section.label}</span>
            </button>
          );
        })}
      </div>

      {detailState.error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <h4 className="text-xs font-medium">Healie detail error</h4>
            <p className="text-xs text-rose-300/80 mt-1">{detailState.error}</p>
          </div>
        </div>
      )}

      {/* Overview tab */}
      {activeSection === "overview" && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile & Consents */}
            <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
                <User className="w-4 h-4 text-[#c9aef7]" />
                <h3 className="text-xs font-medium text-white uppercase tracking-wider">Profile & Consent</h3>
              </div>

              <div className="flex flex-col gap-3.5 text-xs text-[#a8a3b3]">
                <div className="flex justify-between items-center py-0.5">
                  <span>Phone number</span>
                  <span className="font-semibold text-white">{selectedHealie.phone_number ?? "Not provided"}</span>
                </div>
                <div className="flex justify-between items-center py-0.5">
                  <span>Created at</span>
                  <span className="font-semibold text-white">{formatActivity(selectedHealie.created_at)}</span>
                </div>
                
                <div className="flex justify-between items-center py-0.5">
                  <span>Consent to AI</span>
                  <span className={`px-2 py-0.5 rounded-full font-medium border text-[10px] ${
                    selectedHealie.consent_to_ai 
                      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                      : "bg-rose-500/10 border-rose-500/25 text-rose-300"
                  }`}>
                    {selectedHealie.consent_to_ai ? "Accepted" : "Not accepted"}
                  </span>
                </div>

                <div className="flex justify-between items-center py-0.5">
                  <span>Consent to data processing</span>
                  <span className={`px-2 py-0.5 rounded-full font-medium border text-[10px] ${
                    selectedHealie.consent_to_data_processing
                      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                      : "bg-rose-500/10 border-rose-500/25 text-rose-300"
                  }`}>
                    {selectedHealie.consent_to_data_processing ? "Accepted" : "Not accepted"}
                  </span>
                </div>

                <div className="flex justify-between items-start py-0.5">
                  <span className="mt-0.5">Consultation profile</span>
                  <span className={`text-right font-medium max-w-[160px] truncate ${
                    selectedHealie.consultation_profile_complete ? "text-emerald-300" : "text-amber-300"
                  }`}>
                    {selectedHealie.consultation_profile_complete
                      ? "Complete"
                      : selectedHealie.missing_profile_fields.join(", ")}
                  </span>
                </div>

                <div className="flex justify-between items-center py-0.5">
                  <span>Latest chat signal</span>
                  <span className={`px-2 py-0.5 rounded-full font-medium border text-[10px] ${
                    selectedHealie.latest_chat_escalation
                      ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                      : selectedHealie.latest_chat_severity && selectedHealie.latest_chat_severity !== "none"
                        ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
                        : "bg-[#2d243c] border-[#3c314d] text-[#a8a3b3]"
                  }`}>
                    {selectedHealie.latest_chat_escalation
                      ? "Escalation suggested"
                      : selectedHealie.latest_chat_severity
                        ? selectedHealie.latest_chat_severity
                        : "No active signal"}
                  </span>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
                <Activity className="w-4 h-4 text-[#c9aef7]" />
                <h3 className="text-xs font-medium text-white uppercase tracking-wider">Current Metrics</h3>
              </div>

              <div className="grid grid-cols-2 gap-3.5 h-full">
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Assessments</span>
                  <p className="text-xl font-semibold text-white mt-1">
                    {selectedHealie.metrics.completed_assessments}
                  </p>
                </div>
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Chats</span>
                  <p className="text-xl font-semibold text-white mt-1">
                    {selectedHealie.metrics.active_chats}
                  </p>
                </div>
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Upcoming Bookings</span>
                  <p className="text-xl font-semibold text-white mt-1">
                    {selectedHealie.metrics.upcoming_appointments}
                  </p>
                </div>
                <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 flex flex-col justify-between hover:bg-white/[0.04] transition-all">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[#827a90]">Failed Alerts</span>
                  <p className="text-xl font-semibold text-rose-400 mt-1">
                    {selectedHealie.metrics.failed_notifications}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Outreach case */}
            <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4 justify-between">
              <div>
                <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
                  <Inbox className="w-4 h-4 text-[#c9aef7]" />
                  <h3 className="text-xs font-medium text-white uppercase tracking-wider">Outreach & Case</h3>
                </div>
                <div className="mt-3.5 flex flex-col gap-2">
                  <div className="flex justify-between items-center py-1">
                    <span className="text-xs text-[#a8a3b3]">Outreach Status</span>
                    <span className="text-[10px] font-semibold text-[#c9aef7] capitalize bg-[#ae87ef]/10 px-2 py-0.5 rounded border border-[#ae87ef]/20">
                      {selectedHealie.controls.outreach_status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-xs text-[#a8a3b3]">Safety Case</span>
                    <span className="text-xs font-semibold text-white capitalize">
                      {detailState.detail?.safety_case.status === "none"
                        ? "No open case"
                        : detailState.detail?.safety_case.status.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="w-full mt-4 py-2.5 bg-[#ae87ef]/10 hover:bg-[#ae87ef]/20 border border-[#ae87ef]/30 text-[#c9aef7] hover:text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                onClick={() => setActiveSection("safety")}
              >
                Manage Safety & Outreach
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <section className={`${styles.panel} ${styles.detailFullRowPanel}`.trim()}>
            <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-6 relative overflow-hidden">
              <div className="flex items-center gap-2 pb-4 border-b border-[#3c314d]/40">
                <Lock className="w-4 h-4 text-[#c9aef7]" />
                <h3 className="text-sm font-semibold text-white">Healie Access & Controls</h3>
              </div>

              <div className={styles.controlRows}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mt-6">
              {overviewControlRows.map((control) => (
                <article
                  key={control.label}
                  className="flex flex-col justify-between gap-3 p-4 bg-white/[0.02] border border-white/[0.05] rounded-xl hover:bg-white/[0.04] transition-all"
                >
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-semibold text-white">{control.label}</p>
                    <p className="text-[10px] text-[#a8a3b3] leading-relaxed">
                      {control.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/[0.04]">
                    <span className="text-[10px] font-medium text-[#827a90]">Status</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={control.enabled}
                      aria-label={control.label}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#ae87ef]/40 ${
                        control.enabled ? "bg-[#ae87ef]" : "bg-[#2d243c]"
                      }`}
                      onClick={() =>
                        setPendingModalTarget({
                          kind: "healie",
                          action: control.action,
                        })
                      }
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          control.enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </article>
              ))}
                </div>
              </div>

            {/* Danger Zone */}
            <div className="mt-8 border border-red-500/20 bg-red-500/[0.03] rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-medium text-white uppercase tracking-wider">Danger Zone</h4>
                  <p className="text-xs text-[#a8a3b3] mt-1 leading-relaxed">
                    Delete the healie account permanently. This cannot be undone.
                  </p>
                </div>
              </div>
              
              <div className={`${styles.actionRow} ${styles.deleteActionsRow} shrink-0`.trim()}>
                <button
                  type="button"
                  className={`${styles.dangerButton} px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer`}
                  onClick={() =>
                    setPendingModalTarget({
                      kind: "delete_user",
                      action: "delete_user",
                    })
                  }
                >
                  Delete user
                </button>
              </div>
            </div>
            </div>
          </section>
        </div>
      )}

      {/* Consultations tab */}
      {activeSection === "consultations" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Booking List */}
          <div className="lg:col-span-2 border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
              <CalendarRange className="w-4 h-4 text-[#c9aef7]" />
              <h3 className="text-xs font-medium text-white uppercase tracking-wider">Consultations Booking Support</h3>
            </div>

            <div className="flex flex-col gap-3">
              {detailState.detail?.consultations.length === 0 ? (
                <div className="py-12 text-center flex flex-col items-center justify-center">
                  <Calendar className="w-8 h-8 text-[#6a6279] mb-2" />
                  <p className="text-sm font-semibold text-white">No consultations yet</p>
                  <p className="text-xs text-[#a8a3b3] mt-1">This healie does not have consultation records yet.</p>
                </div>
              ) : (
                detailState.detail?.consultations.map((consultation) => {
                  const cancellable = [
                    "payment_pending",
                    "requested",
                    "confirmed",
                  ].includes(consultation.status);
                  const hasPendingCancellation =
                    hasPendingHealieCancellationRequest({
                      status: consultation.status,
                      healie_cancellation_requested_at:
                        consultation.healie_cancellation_requested_at,
                    });

                  return (
                    <article
                      key={consultation.id}
                      className="p-4 bg-white/[0.02] border border-white/[0.05] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.04] transition-all"
                    >
                      <div className="flex flex-col gap-1 text-xs">
                        <p className="font-semibold text-white text-sm">
                          {consultation.healer_name}
                        </p>
                        <p className="text-[#a8a3b3] flex items-center gap-1.5 mt-0.5">
                          <Clock className="w-3.5 h-3.5 text-[#6a6279]" />
                          {formatAdminDateTime(consultation.starts_at)}
                          <span className="text-[#6a6279]">•</span>
                          <span className="capitalize">{consultation.consultation_mode}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="px-2 py-0.5 bg-[#ae87ef]/10 border border-[#ae87ef]/20 rounded text-[#c9aef7] text-[10px] font-semibold uppercase">
                            Status: {consultation.status}
                          </span>
                          {consultation.payment_status && (
                            <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-emerald-300 text-[10px] font-semibold uppercase">
                              Payment: {consultation.payment_status}
                            </span>
                          )}
                          {consultation.payment_source_label && (
                            <span className="text-[10px] text-[#827a90]">
                              ({consultation.payment_source_label})
                            </span>
                          )}
                        </div>
                        
                        {consultation.booking_notes && (
                          <div className="mt-2.5 p-2 bg-[#171122]/80 border border-[#3c314d]/40 rounded text-[11px] text-[#a8a3b3] italic leading-normal">
                            Healie note: {consultation.booking_notes}
                          </div>
                        )}

                        {hasPendingCancellation && (
                          <div className="mt-2.5 p-2 bg-rose-500/10 border border-rose-500/25 rounded text-[10px] text-rose-300 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold">Cancellation Requested</p>
                              <p className="text-rose-300/80 mt-0.5">
                                Requested at {formatAdminDateTime(consultation.healie_cancellation_requested_at)}. Review payment/refunds before canceling.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 flex items-end justify-end">
                        {cancellable && (
                          <button
                            type="button"
                            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                            onClick={() =>
                              setPendingModalTarget({
                                kind: "appointment",
                                action: "cancel_appointment",
                                appointmentId: consultation.id,
                              })
                            }
                          >
                            {hasPendingCancellation ? "Approve and cancel" : "Cancel"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Secondary Notifications Column */}
          <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
              <Mail className="w-4 h-4 text-[#c9aef7]" />
              <h3 className="text-xs font-medium text-white uppercase tracking-wider">Notifications</h3>
            </div>

            <p className="text-xs text-[#a8a3b3] leading-relaxed">
              Retry email notifications that bounced, failed or were suppressed.
            </p>

            <div className="flex flex-col gap-3.5 mt-2">
              {detailState.detail?.notifications.length === 0 ? (
                <div className="py-8 text-center flex flex-col items-center justify-center">
                  <Mail className="w-7 h-7 text-[#6a6279] mb-1.5" />
                  <p className="text-xs font-semibold text-white">No notifications</p>
                  <p className="text-[10px] text-[#827a90] mt-0.5">Email history unavailable.</p>
                </div>
              ) : (
                detailState.detail?.notifications.map((notification) => {
                  const retryable =
                    notification.queue_status === "failed" ||
                    notification.delivery_status === "bounced" ||
                    notification.delivery_status === "complained" ||
                    notification.delivery_status === "suppressed";

                  return (
                    <article
                      key={notification.id}
                      className="p-3.5 bg-white/[0.01] border border-white/[0.04] rounded-xl flex flex-col gap-2 hover:bg-white/[0.03] transition-all"
                    >
                      <div>
                        <h4 className="text-xs font-semibold text-white truncate max-w-full">
                          {notification.subject ?? notification.template_key}
                        </h4>
                        <p className="text-[10px] text-[#827a90] mt-0.5">
                          {formatAdminDateTime(notification.created_at)} • {notification.queue_status} / {notification.delivery_status}
                        </p>
                      </div>
                      
                      <p className="text-[11px] text-[#a8a3b3] leading-relaxed break-words">
                        {notification.last_error ?? `Sent to ${notification.to_email}.`}
                      </p>

                      {retryable && (
                        <div className="mt-1 flex justify-end">
                          <button
                            type="button"
                            className="px-3 py-1.5 bg-[#ae87ef]/10 hover:bg-[#ae87ef]/20 border border-[#ae87ef]/30 text-[#c9aef7] hover:text-white rounded-lg text-[10px] font-semibold transition-all cursor-pointer"
                            onClick={() =>
                              setPendingModalTarget({
                                kind: "notification",
                                action: "retry_notification",
                                notificationId: notification.id,
                              })
                            }
                          >
                            Retry email
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Safety tab */}
      {activeSection === "safety" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Risk Signals timeline */}
          <div className="lg:col-span-2 border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
              <ShieldAlert className="w-4 h-4 text-[#c9aef7]" />
              <h3 className="text-xs font-medium text-white uppercase tracking-wider">Latest Eiva Activity</h3>
            </div>

            <div className="flex flex-col gap-4 relative pl-4 border-l border-[#3c314d]/40 ml-2 mt-2">
              {detailState.detail?.risk_signals.length === 0 ? (
                <div className="py-12 text-center pl-0 flex flex-col items-center justify-center -ml-4">
                  <ShieldAlert className="w-8 h-8 text-[#6a6279] mb-2" />
                  <p className="text-sm font-semibold text-white">No safety signals</p>
                  <p className="text-xs text-[#a8a3b3] mt-1">We have not recorded recent safety concerns.</p>
                </div>
              ) : (
                detailState.detail?.risk_signals.map((signal) => {
                  const isFlagged = signal.severity === "high";
                  return (
                    <div key={signal.id} className="relative group">
                      {/* Timeline dot */}
                      <span className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#171122] ${
                        isFlagged ? "bg-rose-500" : "bg-amber-400"
                      }`} />
                      
                      <div className="p-3.5 bg-white/[0.01] border border-white/[0.04] rounded-xl hover:bg-white/[0.03] transition-all">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-xs font-medium text-white">{signal.title}</h4>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider ${
                            isFlagged ? "bg-rose-500/10 text-rose-300 border border-rose-500/20" : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                          }`}>
                            {signal.severity}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#827a90] mt-1">
                          {formatAdminDateTime(signal.timestamp)} • Source: {signal.source}
                        </p>
                        <p className="text-xs text-[#a8a3b3] mt-2.5 leading-relaxed">
                          {signal.summary}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Case management */}
          <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
              <Activity className="w-4 h-4 text-[#c9aef7]" />
              <h3 className="text-xs font-medium text-white uppercase tracking-wider">Case Management</h3>
            </div>

            {/* Safety Case Status Card */}
            <div className="p-4 bg-white/[0.02] border border-white/[0.05] rounded-xl flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#827a90]">Safety Case Status</span>
                <p className="text-sm font-semibold text-white mt-1 capitalize">
                  {detailState.detail?.safety_case.status === "none"
                    ? "No open case"
                    : detailState.detail?.safety_case.status.replace(/_/g, " ")}
                </p>
              </div>
              {detailState.detail?.safety_case.updated_at && (
                <p className="text-[10px] text-[#827a90] mt-3">
                  Updated: {formatAdminDateTime(detailState.detail.safety_case.updated_at)}
                </p>
              )}
            </div>

            {/* Outreach Form */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-[#a8a3b3]">Outreach Status</span>
                <select
                  className="w-full bg-[#171122] border border-[#3c314d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#ae87ef]"
                  value={outreachStatus}
                  onChange={(event) =>
                    setOutreachStatus(event.target.value as HealieOutreachStatus)
                  }
                >
                  <option value="new">New</option>
                  <option value="under_review">Under review</option>
                  <option value="contact_attempted">Contact attempted</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-[#a8a3b3]">Outreach Note</span>
                <textarea
                  rows={3}
                  className="w-full bg-[#171122] border border-[#3c314d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#ae87ef] placeholder-[#6a6279]"
                  value={outreachNote}
                  onChange={(event) => setOutreachNote(event.target.value)}
                  placeholder="Add a brief outreach or safety handoff note."
                />
              </div>

              <button
                type="button"
                className="w-full py-2 bg-[#ae87ef] hover:bg-[#ae87ef]/90 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                onClick={() => void handleOutreachSave()}
                disabled={detailState.actionPending}
              >
                Save outreach status
              </button>
            </div>

            {/* Urgent Review Case Gating */}
            <div className="p-4 bg-rose-500/[0.03] border border-rose-500/20 rounded-xl flex flex-col gap-3">
              <div>
                <h4 className="text-xs font-medium text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  Urgent review
                </h4>
                <p className="text-[10px] text-[#a8a3b3] mt-1 leading-normal">
                  Open a safety review case if this healie needs immediate team attention.
                </p>
              </div>
              
              <div className="flex gap-2.5 mt-1">
                <button
                  type="button"
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-medium transition-colors cursor-pointer"
                  onClick={() =>
                    setPendingModalTarget({
                      kind: "healie",
                      action: "flag_risk",
                    })
                  }
                >
                  Flag Urgent
                </button>
                <button
                  type="button"
                  className="flex-1 py-2 bg-[#2d243c] hover:bg-white/[0.04] border border-[#3c314d] text-white rounded-lg text-[10px] font-medium transition-all cursor-pointer"
                  onClick={() =>
                    setPendingModalTarget({
                      kind: "healie",
                      action: "resolve_risk",
                    })
                  }
                >
                  Resolve
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notes tab */}
      {activeSection === "notes" && (
        <div className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
            <FileText className="w-4 h-4 text-[#c9aef7]" />
            <h3 className="text-xs font-medium text-white uppercase tracking-wider">Internal healie notes</h3>
          </div>

          <form onSubmit={handleAddNoteSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#a8a3b3]">New note</span>
              <textarea
                rows={3}
                className="w-full bg-[#171122] border border-[#3c314d] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#ae87ef] placeholder-[#6a6279]"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add collaborative support or review context."
              />
            </div>
            
            {noteError && (
              <p className="text-xs text-rose-400 font-semibold">{noteError}</p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-[#ae87ef] hover:bg-[#ae87ef]/90 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                disabled={noteSaving}
              >
                {noteSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Add Note
              </button>
            </div>
          </form>

          {/* Notes List */}
          <div className="flex flex-col gap-3.5 mt-2 pt-2 border-t border-[#3c314d]/40">
            {(!detailState.detail?.notes || detailState.detail.notes.length === 0) ? (
              <div className="py-8 text-center text-xs text-[#827a90]">
                No notes have been added yet.
              </div>
            ) : (
              detailState.detail.notes.map((note) => (
                <article
                  key={note.id}
                  className="p-4 bg-white/[0.01] border border-white/[0.04] rounded-xl flex flex-col gap-2 hover:bg-white/[0.02] transition-all"
                >
                  <div className="flex items-center justify-between text-[10px] text-[#827a90]">
                    <span className="font-semibold text-white">
                      {note.author.full_name ?? note.author.email ?? "Admin"}
                    </span>
                    <span>{formatAdminDateTime(note.created_at)}</span>
                  </div>
                  <p className="text-xs text-[#a8a3b3] leading-relaxed whitespace-pre-wrap">
                    {note.note_text}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* Audit tab */}
      {activeSection === "audit" && (
        <section className="border border-[#3c314d]/50 bg-[#1a1326]/60 rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#3c314d]/40">
            <History className="w-4 h-4 text-[#c9aef7]" />
            <h3 className="text-xs font-medium text-white uppercase tracking-wider">Recent Admin Actions</h3>
          </div>

          <p className="text-xs text-[#a8a3b3]">
            IMMUTABLE LOG: Every sensitive support or safety action is cataloged here with reason and actor details.
          </p>

          <div className="flex flex-col gap-4 relative pl-4 border-l border-[#3c314d]/40 ml-2 mt-2">
            {detailState.detail?.recent_actions.length === 0 ? (
              <div className="py-12 text-center pl-0 flex flex-col items-center justify-center -ml-4">
                <History className="w-8 h-8 text-[#6a6279] mb-2" />
                <p className="text-sm font-semibold text-white">No actions recorded</p>
                <p className="text-xs text-[#a8a3b3] mt-1">No auditable actions have been made yet on this healie.</p>
              </div>
            ) : (
              detailState.detail?.recent_actions.map((action) => (
                <div key={action.id} className="relative group">
                  <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#ae87ef] ring-4 ring-[#171122]" />
                  
                  <div className="p-3.5 bg-white/[0.01] border border-white/[0.04] rounded-xl hover:bg-white/[0.02] transition-all">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="text-xs font-medium text-white capitalize">
                        {action.action_type.replace(/_/g, " ")}
                      </h4>
                      <span className="text-[10px] text-[#827a90]">
                        {formatAdminDateTime(action.created_at)}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#827a90] mt-0.5">
                      Actor: {action.actor.full_name ?? action.actor.email ?? "Admin"}
                    </p>
                    <p className="text-xs text-[#a8a3b3] mt-2.5 leading-relaxed italic bg-[#171122]/60 p-2.5 border border-[#3c314d]/30 rounded">
                      {action.reason ?? "No explicit reason was recorded for this action."}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Action Gating Modal */}
      {pendingModalTarget && (
        <div className="fixed inset-0 bg-[#0c0814]/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" role="presentation">
          <div className="w-full max-w-md bg-[#1a1326] border border-[#3e344e] rounded-2xl p-6 shadow-2xl relative flex flex-col gap-4">
            
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-medium text-[#c9aef7] uppercase tracking-wider">
                {pendingModalTarget.kind === "delete_user" ? "Delete account" : "Confirm action"}
              </span>
              <h3 className="text-base font-semibold text-white">
                {pendingModalTarget.kind === "delete_user"
                  ? "Are you sure you want to Delete this healie?"
                  : getActionConfig(pendingModalTarget).title}
              </h3>
              {pendingModalTarget.kind !== "delete_user" && (
                <p className="text-xs text-[#a8a3b3] mt-1 leading-normal">
                  {getActionConfig(pendingModalTarget).helper}
                </p>
              )}
            </div>

            {pendingModalTarget.kind === "delete_user" ? (
              <div className="border border-rose-500/20 bg-rose-500/5 rounded-xl p-4 text-xs text-rose-300 leading-normal flex flex-col gap-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  This action is permanent
                </p>
                <p className="text-rose-300/80">
                  This action cannot be undone. The healie's sign-in and profile data will be removed. Historical appointment, payment, and audit records will be retained.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-[#a8a3b3]">
                  {getActionConfig(pendingModalTarget).reasonLabel}
                </span>
                <textarea
                  className="w-full bg-[#171122] border border-[#3c314d] rounded-xl p-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#ae87ef] placeholder-[#6a6279]"
                  rows={3}
                  value={modalReason}
                  onChange={(event) => setModalReason(event.target.value)}
                  placeholder={getActionConfig(pendingModalTarget).reasonPlaceholder}
                />
              </div>
            )}

            {modalError && (
              <p className="text-xs text-rose-400 font-semibold">{modalError}</p>
            )}

            <div className="flex justify-end gap-2.5 mt-2">
              <button
                type="button"
                className="px-4 py-2 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] text-[#a8a3b3] hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                onClick={() => {
                  setPendingModalTarget(null);
                  setModalReason("");
                  setModalError(null);
                }}
                disabled={detailState.actionPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`px-4 py-2 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  pendingModalTarget.kind === "delete_user" || getActionConfig(pendingModalTarget).tone === "danger"
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-[#ae87ef] hover:bg-[#ae87ef]/90"
                }`}
                onClick={() => void handleActionSubmit()}
                disabled={detailState.actionPending}
              >
                {detailState.actionPending
                  ? pendingModalTarget.kind === "delete_user"
                    ? "Deleting..."
                    : "Saving..."
                  : pendingModalTarget.kind === "delete_user"
                    ? "Delete"
                    : getActionConfig(pendingModalTarget).submitLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
