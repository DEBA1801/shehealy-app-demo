export function isAllowedHealerAppointmentStatusTransition(params: {
  currentStatus: string;
  nextStatus: string;
}): boolean {
  if (params.currentStatus === params.nextStatus) {
    return true;
  }

  switch (params.currentStatus) {
    case "requested":
      return params.nextStatus === "cancelled";
    case "confirmed":
      return (
        params.nextStatus === "completed" ||
        params.nextStatus === "cancelled" ||
        params.nextStatus === "no_show"
      );
    case "completed":
    case "cancelled":
    case "no_show":
    case "payment_pending":
    case "payment_failed":
    case "payment_expired":
    default:
      return false;
  }
}
