import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  AdminInvitationError,
  resendAdminInvitation,
  revokeAdminInvitation,
} from '@/src/features/admin/lib/adminInvitations';

type RouteContext = { params: Promise<{ invitationId: string }> };
type InvitationActionBody = { action?: unknown };

function errorResponse(error: unknown): NextResponse<{ error: string }> {
  if (error instanceof AdminAuthError || error instanceof AdminInvitationError) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }

  console.error('Unexpected admin invitation action error:', error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Internal server error.' },
    { status: 500 }
  );
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  let body: InvitationActionBody;

  try {
    body = (await request.json()) as InvitationActionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { invitationId } = await context.params;

    if (body.action === 'resend') {
      return NextResponse.json({
        success: true,
        invitation: await resendAdminInvitation({
          adminUserId: adminUser.id,
          invitationId,
        }),
      });
    }

    if (body.action === 'revoke') {
      await revokeAdminInvitation({
        adminUserId: adminUser.id,
        invitationId,
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
