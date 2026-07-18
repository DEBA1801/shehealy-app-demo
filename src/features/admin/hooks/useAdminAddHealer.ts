import { useEffect, useState } from "react";
import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";

export type SpecializationOption = {
  id: number;
  name: string;
  code: string;
};

export type SuccessData = {
  healerUserId: string;
  temporaryPassword: string;
};

export function useAdminAddHealer() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<SuccessData | null>(null);
  const [specializations, setSpecializations] = useState<SpecializationOption[]>([]);
  const [specializationsLoading, setSpecializationsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSpecs() {
      setSpecializationsLoading(true);
      try {
        const response = await adminFetchJson<{ items: SpecializationOption[] }>(
          "/api/admin/specializations",
          { nextPath: "/admin?workspace=healers" }
        );
        if (active && response && "items" in response) {
          setSpecializations(response.items);
        }
      } catch (err) {
        console.error("Failed to load medical specializations:", err);
      } finally {
        if (active) setSpecializationsLoading(false);
      }
    }
    void loadSpecs();
    return () => {
      active = false;
    };
  }, []);

  async function submitHealer(payload: Record<string, any>) {
    setLoading(true);
    setError(null);
    setSuccessData(null);

    try {
      const response = await adminFetchJson<SuccessData>("/api/admin/add-healer", {
        method: "POST",
        body: JSON.stringify(payload),
        nextPath: "/admin?workspace=healers",
      });

      if (response && "error" in response) {
        throw new Error((response as any).error || "Failed to create healer profile.");
      }

      setSuccessData(response);
      return response;
    } catch (err: any) {
      setError(err?.message || "Failed to create healer profile.");
      throw err;
    } finally {
      setLoading(false);
    }
  }

  return {
    loading,
    error,
    successData,
    specializations,
    specializationsLoading,
    submitHealer,
    resetSuccess: () => setSuccessData(null),
  };
}
