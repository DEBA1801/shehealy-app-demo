export type DoctorAppointmentStatusValue =
  | "requested"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type DoctorAppointmentStatusVariant =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export type DoctorAppointmentQuickActionId =
  | "confirm"
  | "cancel"
  | "reschedule"
  | "open_notes"
  | "mark_unattended";

export type DoctorAppointmentQuickAction = {
  id: DoctorAppointmentQuickActionId;
  label: string;
  tone: "primary" | "secondary" | "destructive";
  nextStatus?: DoctorAppointmentStatusValue;
};

type DoctorAppointmentTimingInput = {
  startsAt: string;
  endsAt: string | null;
};

type DoctorAppointmentPresentationInput = DoctorAppointmentTimingInput & {
  status: DoctorAppointmentStatusValue;
};

type DoctorAppointmentActionsInput = DoctorAppointmentPresentationInput & {
  canReschedule: boolean;
};

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return Number.NaN;
  }

  return new Date(value).getTime();
}

function getAppointmentEndMs(params: DoctorAppointmentTimingInput): number {
  const endsAt = getTimestampMs(params.endsAt);

  if (!Number.isNaN(endsAt)) {
    return endsAt;
  }

  return getTimestampMs(params.startsAt);
}

export function isDoctorAppointmentInProgress(
  params: DoctorAppointmentTimingInput,
): boolean {
  const now = Date.now();
  const startsAt = getTimestampMs(params.startsAt);
  const endsAt = getTimestampMs(params.endsAt);

  if (Number.isNaN(startsAt)) {
    return false;
  }

  if (!Number.isNaN(endsAt)) {
    return startsAt <= now && endsAt >= now;
  }

  return Math.abs(startsAt - now) <= 30 * 60 * 1000;
}

export function isDoctorAppointmentPast(
  params: DoctorAppointmentTimingInput,
): boolean {
  const appointmentEndMs = getAppointmentEndMs(params);

  return !Number.isNaN(appointmentEndMs) && appointmentEndMs < Date.now();
}

export function getDoctorAppointmentStatusPresentation(
  params: DoctorAppointmentPresentationInput,
): {
  label: string;
  description: string;
  variant: DoctorAppointmentStatusVariant;
} {
  if (
    params.status === "confirmed" &&
    isDoctorAppointmentInProgress({
      startsAt: params.startsAt,
      endsAt: params.endsAt,
    })
  ) {
    return {
      label: "In progress",
      description: "This consultation is currently underway.",
      variant: "in_progress",
    };
  }

  switch (params.status) {
    case "requested":
      return {
        label: "Pending confirmation",
        description:
          "This patient is waiting for you to confirm the appointment.",
        variant: "pending",
      };
    case "confirmed":
      return {
        label: "Confirmed",
        description: isDoctorAppointmentPast({
          startsAt: params.startsAt,
          endsAt: params.endsAt,
        })
          ? "This visit has passed and still needs to be closed."
          : "This appointment is confirmed and scheduled.",
        variant: "confirmed",
      };
    case "completed":
      return {
        label: "Completed",
        description: "This consultation has been completed.",
        variant: "completed",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        description: "This appointment has been cancelled.",
        variant: "cancelled",
      };
    case "no_show":
      return {
        label: "Unattended",
        description: "The patient did not attend this visit.",
        variant: "cancelled",
      };
  }
}

export function getDoctorAppointmentQuickActions(
  params: DoctorAppointmentActionsInput,
): DoctorAppointmentQuickAction[] {
  if (params.status === "requested") {
    return [
      {
        id: "confirm",
        label: "Confirm appointment",
        tone: "primary",
        nextStatus: "confirmed",
      },
      {
        id: "cancel",
        label: "Cancel appointment",
        tone: "destructive",
        nextStatus: "cancelled",
      },
    ];
  }

  if (params.status !== "confirmed") {
    return [];
  }

  if (
    isDoctorAppointmentInProgress({
      startsAt: params.startsAt,
      endsAt: params.endsAt,
    })
  ) {
    return [
      {
        id: "open_notes",
        label: "Open consultation notes",
        tone: "primary",
      },
    ];
  }

  if (
    isDoctorAppointmentPast({
      startsAt: params.startsAt,
      endsAt: params.endsAt,
    })
  ) {
    return [
      {
        id: "mark_unattended",
        label: "Mark unattended",
        tone: "destructive",
        nextStatus: "no_show",
      },
    ];
  }

  return [
    ...(params.canReschedule
      ? ([
          {
            id: "reschedule",
            label: "Reschedule",
            tone: "secondary",
          },
        ] satisfies DoctorAppointmentQuickAction[])
      : []),
    {
      id: "cancel",
      label: "Cancel appointment",
      tone: "destructive",
      nextStatus: "cancelled",
    },
  ];
}
