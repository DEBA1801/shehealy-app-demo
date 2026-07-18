import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import type { HealerSalutation } from "@/src/shared/lib/healerName";
import type { HealerSpecialization } from "@/src/shared/lib/healerSpecialization";
import type { HealerEducationEntry } from "@/src/features/healer/lib/healerAuth";
import {
  invalidateHealerDirectoryCache,
  type HealerConsultationMode,
} from "@/src/shared/lib/healers";
import { ensureRecurringAvailabilitySlots } from "@/src/shared/lib/healerRecurringAvailability";

export function generateTemporaryPassword(): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
  let password = "";
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

export type AdminAddHealerParams = {
  email: string;
  fullName: string;
  salutation: HealerSalutation;
  specialization: HealerSpecialization;
  phoneNumber: string;
  licenseNumber: string;
  yearsExperience: number;
  bio: string;
  languages: string[];
  education: HealerEducationEntry[];
  specializationIds: number[];
  primarySpecializationId: number;
  consultationModes: HealerConsultationMode[];
  feeAmount: number;
  photoBase64?: string | null;
  photoMimeType?: string | null;
  autoApprove: boolean;
  adminUserId: string;
  availability?: {
    weekdays: number[];
    startTime: string;
    endTime: string;
    timezone: string;
    mode: HealerConsultationMode;
    locationLabel?: string | null;
  } | null;
};

function getExtensionFromMime(mimeType: string): string {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

export async function createHealerAccount(
  params: AdminAddHealerParams & { passwordStr: string },
) {
  // 1. Create Auth User in Supabase auth.users
  const { data: authUser, error: authError } = await withTimeout(
    supabaseServer.auth.admin.createUser({
      email: params.email.trim(),
      password: params.passwordStr,
      email_confirm: true,
      user_metadata: {
        role: "healer",
        full_name: params.fullName.trim(),
      },
    }),
    8000,
  );

  if (authError || !authUser.user) {
    throw new Error(authError?.message || "Failed to create healer auth user.");
  }

  const userId = authUser.user.id;

  try {
    // 2. Create entry in profiles
    const { error: profileError } = await withTimeout(
      (async () =>
        supabaseServer.from("profiles").upsert(
          {
            id: userId,
            full_name: params.fullName.trim(),
            status: "active",
            onboarding_completed: true,
          },
          { onConflict: "id" },
        ))(),
      8000,
    );

    if (profileError) {
      throw new Error(
        (profileError as any).message || "Failed to create main profiles row.",
      );
    }

    // 3. Upload photo if base64 data is present
    let finalPhotoPath: string | null = null;
    if (params.photoBase64 && params.photoMimeType) {
      const base64Content = params.photoBase64.split(";base64,").pop();
      if (base64Content) {
        const buffer = Buffer.from(base64Content, "base64");
        const extension = getExtensionFromMime(params.photoMimeType);
        const path = `healer/${userId}/profile.${extension}`;

        const { error: uploadError } = await withTimeout(
          (async () =>
            supabaseServer.storage
              .from("healer-profile-photos")
              .upload(path, buffer, {
                contentType: params.photoMimeType!,
                upsert: true,
              }))(),
          10000,
        );

        if (uploadError) {
          throw new Error(
            (uploadError as any).message ||
              "Failed to save profile photo to storage.",
          );
        }

        finalPhotoPath = path;
      }
    }

    // 4. Create entry in healer_profiles
    const slugBase = params.fullName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    const generatedSlug = slugBase
      ? `${slugBase}-${userId.slice(0, 6)}`
      : `healer-${userId.slice(0, 6)}`;

    const { error: healerProfileError } = await withTimeout(
      (async () =>
        supabaseServer.from("healer_profiles").insert({
          user_id: userId,
          slug: generatedSlug,
          photo_path: finalPhotoPath,
          phone_number: params.phoneNumber.trim(),
          salutation: params.salutation,
          specialization: params.specialization,
          license_number: params.licenseNumber.trim() || null,
          years_experience: params.yearsExperience,
          bio: params.bio.trim(),
          languages: params.languages,
          education: params.education,
          consultation_modes: params.consultationModes,
          verification_status: params.autoApprove ? "verified" : "pending",
          verified_at: params.autoApprove ? new Date().toISOString() : null,
          is_accepting_healies: true,
          fee_amount: params.feeAmount,
          fee_currency: "INR",
          admin_reviewed_by: params.autoApprove ? params.adminUserId : null,
          admin_reviewed_at: params.autoApprove
            ? new Date().toISOString()
            : null,
          admin_review_reason: params.autoApprove
            ? "Created and auto-approved by admin"
            : null,
        }))(),
      8000,
    );

    if (healerProfileError) {
      throw new Error(
        (healerProfileError as any).message ||
          "Failed to create healer profile record.",
      );
    }

    // 5. Create assignments in healer_specialization_assignments
    if (params.specializationIds && params.specializationIds.length > 0) {
      const { error: assignmentsError } = await withTimeout(
        (async () =>
          supabaseServer.from("healer_specialization_assignments").insert(
            params.specializationIds.map((specId) => ({
              healer_user_id: userId,
              specialization_id: specId,
              is_primary: specId === params.primarySpecializationId,
            })),
          ))(),
        8000,
      );

      if (assignmentsError) {
        throw new Error(
          (assignmentsError as any).message ||
            "Failed to save specialization assignments.",
        );
      }
    }

    // 6. Create availability rule if provided
    if (params.availability && params.availability.weekdays.length > 0) {
      const { error: availabilityError } = await withTimeout(
        (async () =>
          supabaseServer.from("healer_recurring_availability_rules").upsert(
            {
              healer_user_id: userId,
              weekdays: params.availability!.weekdays,
              start_time: params.availability!.startTime,
              end_time: params.availability!.endTime,
              slot_duration_minutes: 60,
              mode: params.availability!.mode,
              location_label:
                params.availability!.locationLabel?.trim() ||
                "Online via SheHealy",
              timezone: params.availability!.timezone || "Asia/Kolkata",
              is_active: true,
            },
            { onConflict: "healer_user_id" },
          ))(),
        8000,
      );

      if (availabilityError) {
        throw new Error(
          (availabilityError as any).message ||
            "Failed to save availability rules.",
        );
      }

      await ensureRecurringAvailabilitySlots([userId]);
    }

    invalidateHealerDirectoryCache();
    console.info("[admin:add-healer] healer account created", {
      healerUserId: userId,
      verificationStatus: params.autoApprove ? "verified" : "pending",
      generatedAvailability: Boolean(
        params.availability && params.availability.weekdays.length > 0,
      ),
    });

    return { userId };
  } catch (error) {
    // Rollback auth user creation if DB transactions fail
    try {
      await supabaseServer.auth.admin.deleteUser(userId);
    } catch (cleanupError) {
      console.error("Rollback error:", cleanupError);
    }
    throw error;
  }
}
