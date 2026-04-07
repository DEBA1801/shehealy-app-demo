"use client";

import { useEffect, useState } from "react";

import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";
import type {
  AdminDoctorListItem,
  AdminDoctorsResponse,
  AdminDoctorView,
} from "@/src/features/admin/lib/adminDoctors";

type UseAdminDoctorsParams = {
  nextPath: string;
  status: AdminDoctorView;
  search: string;
  page: number;
  limit: number;
};

type RosterState = {
  items: AdminDoctorListItem[];
  summary: Record<AdminDoctorView, number>;
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  status: AdminDoctorView;
  search: string;
};

const EMPTY_SUMMARY: Record<AdminDoctorView, number> = {
  all: 0,
  pending: 0,
  verified: 0,
  rejected: 0,
  terminated: 0,
};

export function useAdminDoctors(params: UseAdminDoctorsParams) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterState>({
    items: [],
    summary: EMPTY_SUMMARY,
    page: params.page,
    limit: params.limit,
    total: 0,
    has_more: false,
    status: params.status,
    search: params.search,
  });
  const [actioningDoctorId, setActioningDoctorId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function loadRoster() {
      setLoading(true);
      setError(null);

      try {
        const query = new URLSearchParams({
          status: params.status,
          search: params.search,
          page: String(params.page),
          limit: String(params.limit),
        });
        const data = await adminFetchJson<AdminDoctorsResponse>(
          `/api/admin/doctors?${query.toString()}`,
          {
            nextPath: params.nextPath,
            method: "GET",
          },
        );

        if (!active) {
          return;
        }

        if (!("items" in data)) {
          throw new Error("Failed to load the admin doctor directory.");
        }

        setRoster(data);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading the admin workspace.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRoster();

    return () => {
      active = false;
    };
  }, [
    params.limit,
    params.nextPath,
    params.page,
    params.search,
    params.status,
  ]);

  async function reloadRoster() {
    const query = new URLSearchParams({
      status: params.status,
      search: params.search,
      page: String(params.page),
      limit: String(params.limit),
    });
    const data = await adminFetchJson<AdminDoctorsResponse>(
      `/api/admin/doctors?${query.toString()}`,
      {
        nextPath: params.nextPath,
        method: "GET",
      },
    );

    if (!("items" in data)) {
      throw new Error("Failed to load the admin doctor directory.");
    }

    setRoster(data);
  }

  async function patchDoctor(
    doctorUserId: string,
    body: Record<string, unknown>,
  ) {
    setError(null);
    setActioningDoctorId(doctorUserId);

    try {
      await adminFetchJson<{ success: true }>("/api/admin/doctors", {
        nextPath: params.nextPath,
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          ...body,
        }),
      });

      await reloadRoster();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the doctor profile.",
      );
      throw caughtError;
    } finally {
      setActioningDoctorId(null);
    }
  }

  return {
    loading,
    error,
    roster,
    actioningDoctorId,
    reloadRoster,
    updateVerification(
      doctorUserId: string,
      verificationStatus: "pending" | "verified" | "rejected",
      reason?: string,
    ) {
      return patchDoctor(doctorUserId, {
        verification_status: verificationStatus,
        reason: reason ?? null,
      });
    },
    terminateDoctor(doctorUserId: string, reason: string) {
      return patchDoctor(doctorUserId, {
        action: "terminate",
        reason,
      });
    },
    restoreDoctor(doctorUserId: string, reason: string) {
      return patchDoctor(doctorUserId, {
        action: "restore",
        reason,
      });
    },
  };
}
