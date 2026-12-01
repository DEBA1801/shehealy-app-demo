import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseSecretKey = (
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
)?.trim();

if (!supabaseUrl || !supabaseSecretKey) {
  console.error(
    "Missing env vars: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY",
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_HEALERS = [
  {
    email: "demo.ananya@shehealy-demo.local",
    fullName: "Ananya Sen",
    slug: "ananya-sen",
    salutation: "Dr",
    specialization: "Psychiatrist",
    specializationCode: "psychiatrist",
    phoneNumber: "+919000000001",
    licenseNumber: "DEMO-MCI-10421",
    yearsExperience: 9,
    bio: "Demo Consultant Psychiatrist focusing on women's emotional health, workplace burnout, and structured anxiety support.",
    languages: ["English", "Hindi", "Bengali"],
    education: [
      {
        school_college: "Calcutta Medical College",
        degree: "MD Psychiatry",
        passing_year: "2017",
      },
    ],
    consultationModes: ["video", "voice"],
    feeAmount: 1200,
    photoFile: "public/images/stories/ananya.png",
  },
  {
    email: "demo.meera@shehealy-demo.local",
    fullName: "Meera Iyer",
    slug: "meera-iyer",
    salutation: "Ms",
    specialization: "Psychologist",
    specializationCode: "clinical_psychologist",
    phoneNumber: "+919000000002",
    licenseNumber: "DEMO-RCI-20814",
    yearsExperience: 7,
    bio: "Demo Clinical Psychologist specializing in therapy-led emotional care for life transitions, postpartum stress, and self-worth.",
    languages: ["English", "Tamil", "Hindi"],
    education: [
      {
        school_college: "NIMHANS Bengaluru",
        degree: "M.Phil Clinical Psychology",
        passing_year: "2019",
      },
    ],
    consultationModes: ["video", "chat"],
    feeAmount: 900,
    photoFile: "public/images/stories/meghna.png",
  },
  {
    email: "demo.rhea@shehealy-demo.local",
    fullName: "Rhea Kapoor",
    slug: "rhea-kapoor",
    salutation: "Dr",
    specialization: "Psychologist",
    specializationCode: "trauma_grief_therapist_ptsd_rehabilator",
    phoneNumber: "+919000000003",
    licenseNumber: "DEMO-RCI-30952",
    yearsExperience: 11,
    bio: "Demo Women's Mental Health Specialist supporting recovery from panic, sleep disruption, and acute emotional distress.",
    languages: ["English", "Hindi", "Punjabi"],
    education: [
      {
        school_college: "University of Delhi",
        degree: "PhD Counseling Psychology",
        passing_year: "2015",
      },
    ],
    consultationModes: ["video", "voice", "chat"],
    feeAmount: 1500,
    photoFile: "public/images/stories/ritika.png",
  },
];

async function ensureAuthUser(healer) {
  const { data: listData, error: listError } =
    await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listError) {
    throw new Error(`Failed to list auth users: ${listError.message}`);
  }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === healer.email.toLowerCase(),
  );
  if (existing) {
    return existing.id;
  }

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email: healer.email,
      password: crypto.randomBytes(24).toString("hex"),
      email_confirm: true,
      user_metadata: {
        role: "healer",
        full_name: healer.fullName,
      },
    });

  if (createError || !created.user) {
    throw new Error(
      `Failed to create auth user for ${healer.email}: ${createError?.message}`,
    );
  }

  return created.user.id;
}

async function main() {
  const { data: specs, error: specsError } = await supabase
    .from("medical_specializations")
    .select("id, code");

  if (specsError) {
    throw new Error(
      `Failed to load medical_specializations: ${specsError.message}`,
    );
  }

  const specByCode = new Map((specs ?? []).map((s) => [s.code, s.id]));

  for (const healer of DEMO_HEALERS) {
    const userId = await ensureAuthUser(healer);

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        full_name: healer.fullName,
        status: "active",
        onboarding_completed: true,
      },
      { onConflict: "id" },
    );
    if (profileError) {
      throw new Error(
        `Failed to upsert profile for ${healer.slug}: ${profileError.message}`,
      );
    }

    let photoPath = null;
    const absolutePhotoPath = path.resolve(process.cwd(), healer.photoFile);
    if (fs.existsSync(absolutePhotoPath)) {
      const storagePath = `healer/${userId}/profile.png`;
      const buffer = fs.readFileSync(absolutePhotoPath);
      const { error: uploadError } = await supabase.storage
        .from("healer-profile-photos")
        .upload(storagePath, buffer, {
          contentType: "image/png",
          upsert: true,
        });
      if (uploadError) {
        throw new Error(
          `Failed to upload photo for ${healer.slug}: ${uploadError.message}`,
        );
      }
      photoPath = storagePath;
    }

    const nowIso = new Date().toISOString();
    const { error: healerError } = await supabase
      .from("healer_profiles")
      .upsert(
        {
          user_id: userId,
          slug: healer.slug,
          photo_path: photoPath,
          phone_number: healer.phoneNumber,
          salutation: healer.salutation,
          specialization: healer.specialization,
          license_number: healer.licenseNumber,
          years_experience: healer.yearsExperience,
          bio: healer.bio,
          languages: healer.languages,
          education: healer.education,
          consultation_modes: healer.consultationModes,
          verification_status: "verified",
          verified_at: nowIso,
          is_accepting_healies: true,
          fee_amount: healer.feeAmount,
          fee_currency: "INR",
          admin_review_reason: "Portfolio demo sample healer",
        },
        { onConflict: "user_id" },
      );

    if (healerError) {
      throw new Error(
        `Failed to upsert healer_profile for ${healer.slug}: ${healerError.message}`,
      );
    }

    const specId = specByCode.get(healer.specializationCode);
    if (specId) {
      const { error: specAssignError } = await supabase
        .from("healer_specialization_assignments")
        .upsert(
          {
            healer_user_id: userId,
            specialization_id: specId,
            is_primary: true,
          },
          { onConflict: "healer_user_id,specialization_id" },
        );
      if (specAssignError) {
        console.warn(
          `Warning assigning specialization for ${healer.slug}: ${specAssignError.message}`,
        );
      }
    }

    const { error: ruleError } = await supabase
      .from("healer_recurring_availability_rules")
      .upsert(
        {
          healer_user_id: userId,
          weekdays: [1, 2, 3, 4, 5, 6],
          start_time: "10:00:00",
          end_time: "17:00:00",
          slot_duration_minutes: 60,
          mode: "video",
          location_label: "Online via SheHealy",
          timezone: "Asia/Kolkata",
          is_active: true,
        },
        { onConflict: "healer_user_id" },
      );

    if (ruleError) {
      throw new Error(
        `Failed to upsert recurring rule for ${healer.slug}: ${ruleError.message}`,
      );
    }

    // Seed two upcoming slots starting tomorrow so homepage & /healers show availability immediately
    const { data: existingSlots } = await supabase
      .from("healer_availability_slots")
      .select("id")
      .eq("healer_user_id", userId)
      .eq("status", "available")
      .gt("starts_at", nowIso)
      .limit(1);

    if (!existingSlots || existingSlots.length === 0) {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrow.setUTCHours(5, 30, 0, 0); // 11:00 AM IST
      const slot1End = new Date(tomorrow.getTime() + 60 * 60 * 1000);
      const slot2Start = new Date(tomorrow.getTime() + 2 * 60 * 60 * 1000);
      const slot2End = new Date(slot2Start.getTime() + 60 * 60 * 1000);

      const { error: slotError } = await supabase
        .from("healer_availability_slots")
        .insert([
          {
            healer_user_id: userId,
            starts_at: tomorrow.toISOString(),
            ends_at: slot1End.toISOString(),
            mode: "video",
            status: "available",
            location_label: "Online via SheHealy",
          },
          {
            healer_user_id: userId,
            starts_at: slot2Start.toISOString(),
            ends_at: slot2End.toISOString(),
            mode: "video",
            status: "available",
            location_label: "Online via SheHealy",
          },
        ]);

      if (slotError) {
        throw new Error(
          `Failed to insert sample slots for ${healer.slug}: ${slotError.message}`,
        );
      }
    }

    console.log(`Seeded demo healer: ${healer.fullName} (${healer.slug})`);
  }

  console.log("All 3 demo healers seeded successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
