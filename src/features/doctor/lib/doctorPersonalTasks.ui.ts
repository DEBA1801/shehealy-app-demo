// UI utilities and types for doctor personal tasks
// This file has NO server dependencies and is safe for client-side usage

export type DoctorPersonalTaskStatus = "open" | "completed";

export type DoctorPersonalTask = {
  id: string;
  doctor_user_id: string;
  title: string;
  notes: string | null;
  status: DoctorPersonalTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

function getTaskTimestamp(value: string | null): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function sortDoctorPersonalTasks(
  tasks: DoctorPersonalTask[],
): DoctorPersonalTask[] {
  return [...tasks].sort((left, right) => {
    if (left.status !== right.status) {
      return left.status === "open" ? -1 : 1;
    }

    if (left.status === "completed") {
      return (
        getTaskTimestamp(left.completed_at) -
        getTaskTimestamp(right.completed_at)
      );
    }

    return (
      getTaskTimestamp(left.created_at) - getTaskTimestamp(right.created_at)
    );
  });
}

export function orderDoctorPersonalTasksForDisplay(
  tasks: DoctorPersonalTask[],
): DoctorPersonalTask[] {
  return sortDoctorPersonalTasks(tasks);
}
