import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, requireAdminUserFromRequest } from "@/src/features/admin/lib/adminAuth";
import { generateTemporaryPassword, createHealerAccount } from "@/src/features/admin/lib/adminAddHealer";

export async function POST(request: NextRequest) {
  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const body = await request.json();

    // Server-side validation of required fields
    if (!body.email || !body.fullName || !body.salutation || !body.specialization || !body.phoneNumber) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const tempPassword = generateTemporaryPassword();

    const result = await createHealerAccount({
      ...body,
      passwordStr: tempPassword,
      adminUserId: adminUser.id,
    });

    return NextResponse.json({
      success: true,
      healerUserId: result.userId,
      temporaryPassword: tempPassword,
    }, { status: 201 });
  } catch (error) {
    console.error("Error creating healer profile via admin:", error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error." },
      { status: 500 }
    );
  }
}
