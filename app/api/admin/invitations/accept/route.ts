import { NextRequest, NextResponse } from 'next/server';

import {
  acceptAdminInvitation,
  AdminInvitationError,
  getPublicAdminInvitation,
} from '@/src/features/admin/lib/adminInvitations';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

type AcceptBody = { token?: unknown; password?: unknown };

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? '';

  try {
    const invitation = await getPublicAdminInvitation(token);
    return invitation
      ? NextResponse.json({ invitation })
      : NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
  } catch (error) {
    console.error('Unexpected invitation validation error:', error);
    return NextResponse.json({ error: 'Unable to validate this invitation.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: AcceptBody;

  try {
    enforceRequestBodyLimit(request, 8_192);
    body = (await request.json()) as AcceptBody;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof RangeError ? error.message : 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  try {
    await enforceRateLimit({
      identifier: getRequestIp(request),
      policy: RATE_LIMIT_POLICIES.adminInvitationAcceptIp,
      routeKey: 'admin_invitation_accept_ip',
    });
    await acceptAdminInvitation({
      token: typeof body.token === 'string' ? body.token : '',
      password: typeof body.password === 'string' ? body.password : '',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    if (error instanceof AdminInvitationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    console.error('Unexpected invitation acceptance error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to create the account.' },
      { status: 500 }
    );
  }
}
