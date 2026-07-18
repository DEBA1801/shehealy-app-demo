import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, requireAdminUserFromRequest } from "@/src/features/admin/lib/adminAuth";
import { listActiveMedicalSpecializations } from "@/src/features/healer/lib/healerAuth";

export async function GET(request: NextRequest) {
  try {
    await requireAdminUserFromRequest(request);
    const specializations = await listActiveMedicalSpecializations();
    return NextResponse.json({ items: specializations }, { status: 200 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load specializations." }, { status: 500 });
  }
}
