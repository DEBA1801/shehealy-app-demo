import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  AdminInvitationError,
  createAdminInvitation,
  listAdminInvitations,
} from '@/src/features/admin/lib/adminInvitations';

type InvitationBody = {
  email?: unknown;
  full_name?: unknown;
};

function errorResponse(error: unknown): NextResponse<{ error: string }> {
  if (error instanceof AdminAuthError || error instanceof AdminInvitationError) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }

  console.error('Unexpected admin invitation error:', error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Internal server error.' },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    await requireAdminUserFromRequest(request);
    return NextResponse.json({ items: await listAdminInvitations() });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  let body: InvitationBody;

  try {
    body = (await request.json()) as InvitationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const result = await createAdminInvitation({
      adminUserId: adminUser.id,
      email: typeof body.email === 'string' ? body.email : '',
      fullName: typeof body.full_name === 'string' ? body.full_name : '',
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}
