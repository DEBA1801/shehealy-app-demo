import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";

export type HealerPersonalTaskStatus = "open" | "completed";

export type HealerPersonalTask = {
  id: string;
  healer_user_id: string;
  title: string;
  notes: string | null;
  status: HealerPersonalTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type HealerPersonalTaskRecord = HealerPersonalTask;

const HEALER_PERSONAL_TASK_SELECT =
  "id, healer_user_id, title, notes, status, completed_at, created_at, updated_at";

function getTaskTimestamp(value: string | null): number {
  if (!value) {
    return 0;
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function sortHealerPersonalTasks(
  tasks: HealerPersonalTask[],
): HealerPersonalTask[] {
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

export async function listHealerPersonalTasks(
  healerUserId: string,
): Promise<HealerPersonalTask[]> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_personal_tasks")
        .select(HEALER_PERSONAL_TASK_SELECT)
        .eq("healer_user_id", healerUserId)
        .order("created_at", { ascending: true }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load personal tasks.");
  }

  return sortHealerPersonalTasks((data ?? []) as HealerPersonalTaskRecord[]);
}

export async function createHealerPersonalTask(params: {
  healerUserId: string;
  title: string;
  notes?: string | null;
}): Promise<HealerPersonalTask> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_personal_tasks")
        .insert({
          healer_user_id: params.healerUserId,
          title: params.title,
          notes: params.notes?.trim() || null,
        })
        .select(HEALER_PERSONAL_TASK_SELECT)
        .single<HealerPersonalTaskRecord>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to create the personal task.");
  }

  return data;
}

export async function updateHealerPersonalTaskCompletion(params: {
  healerUserId: string;
  taskId: string;
  completed: boolean;
}): Promise<HealerPersonalTask> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_personal_tasks")
        .update({
          status: params.completed ? "completed" : "open",
          completed_at: params.completed ? new Date().toISOString() : null,
        })
        .eq("id", params.taskId)
        .eq("healer_user_id", params.healerUserId)
        .select(HEALER_PERSONAL_TASK_SELECT)
        .single<HealerPersonalTaskRecord>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to update the personal task.");
  }

  return data;
}
