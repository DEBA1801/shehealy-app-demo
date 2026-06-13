import { revalidateTag } from "next/cache";

export const HEALER_WORKSPACE_REVALIDATE_SECONDS = 30;

export function getHealerWorkspaceTag(healerUserId: string): string {
  return `healer-workspace:${healerUserId}`;
}

export function invalidateHealerWorkspaceCache(healerUserId: string): void {
  revalidateTag(getHealerWorkspaceTag(healerUserId), { expire: 0 });
}
