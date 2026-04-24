import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";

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

type DoctorPersonalTaskRecord = DoctorPersonalTask;

const DOCTOR_PERSONAL_TASK_SELECT =
  "id, doctor_user_id, title, notes, status, completed_at, created_at, updated_at";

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

export async function listDoctorPersonalTasks(
  doctorUserId: string,
): Promise<DoctorPersonalTask[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_personal_tasks")
        .select(DOCTOR_PERSONAL_TASK_SELECT)
        .eq("doctor_user_id", doctorUserId)
        .order("created_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load personal tasks.");
  }

  return sortDoctorPersonalTasks((data ?? []) as DoctorPersonalTaskRecord[]);
}

export async function createDoctorPersonalTask(params: {
  doctorUserId: string;
  title: string;
  notes?: string | null;
}): Promise<DoctorPersonalTask> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_personal_tasks")
        .insert({
          doctor_user_id: params.doctorUserId,
          title: params.title,
          notes: params.notes?.trim() || null,
        })
        .select(DOCTOR_PERSONAL_TASK_SELECT)
        .single<DoctorPersonalTaskRecord>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to create the personal task.");
  }

  return data;
}

export async function updateDoctorPersonalTaskCompletion(params: {
  doctorUserId: string;
  taskId: string;
  completed: boolean;
}): Promise<DoctorPersonalTask> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("doctor_personal_tasks")
        .update({
          status: params.completed ? "completed" : "open",
          completed_at: params.completed ? new Date().toISOString() : null,
        })
        .eq("id", params.taskId)
        .eq("doctor_user_id", params.doctorUserId)
        .select(DOCTOR_PERSONAL_TASK_SELECT)
        .single<DoctorPersonalTaskRecord>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to update the personal task.");
  }

  return data;
}
