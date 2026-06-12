import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  normalizeAdminUserRoleFilter,
  type AdminUserMutationAction,
  type AdminUserRole,
  type AdminUsersResponse,
} from '@/src/features/admin/lib/adminUsers';
import {
  createAdminUser,
  listAdminUsers,
  mutateAdminUser,
} from '@/src/features/admin/lib/adminUsersData';

type AdminUsersMutationBody = {
  action?: unknown;
  user_id?: unknown;
  role?: unknown;
  full_name?: unknown;
  email?: unknown;
  password?: unknown;
  phone_number?: unknown;
  reason?: unknown;
};

type AdminUserMutationResponse = { success: true } | { error: string };

function parsePageParam(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? String(fallback), 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

function parseRole(value: unknown): AdminUserRole | null {
  if (value === 'healie' || value === 'patient') {
    return 'healie';
  }

  if (value === 'healer' || value === 'doctor') {
    return 'healer';
  }

  return value === 'admin' ? value : null;
}

function parseCreatableRole(value: unknown): Exclude<AdminUserRole, 'admin'> | null {
  if (value === 'healie' || value === 'patient') {
    return 'healie';
  }

  if (value === 'healer' || value === 'doctor') {
    return 'healer';
  }

  return null;
}

function parseString(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminUsersResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const role = normalizeAdminUserRoleFilter(
      request.nextUrl.searchParams.get('role')
    );
    const search = request.nextUrl.searchParams.get('search') ?? '';
    const page = parsePageParam(request.nextUrl.searchParams.get('page'), 1);
    const limit = parsePageParam(request.nextUrl.searchParams.get('limit'), 20);
    const roster = await listAdminUsers({
      role,
      search,
      page,
      limit,
    });

    return NextResponse.json(roster, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin users:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AdminUserMutationResponse>> {
  let body: AdminUsersMutationBody;

  try {
    body = (await request.json()) as AdminUsersMutationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const role = parseCreatableRole(body.role);
  const fullName = parseString(body.full_name);
  const email = parseString(body.email);
  const password = parseString(body.password);
  const phoneNumber = parseString(body.phone_number) ?? '';

  if (!role) {
    return NextResponse.json({ error: 'A valid role is required.' }, { status: 400 });
  }

  if (!fullName) {
    return NextResponse.json(
      { error: 'full_name is required.' },
      { status: 400 }
    );
  }

  if (!email) {
    return NextResponse.json({ error: 'email is required.' }, { status: 400 });
  }

  if (!password || password.length < 8) {
    return NextResponse.json(
      { error: 'password must be at least 8 characters long.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    await createAdminUser({
      adminUserId: adminUser.id,
      role,
      fullName,
      email,
      password,
      phoneNumber,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while creating an admin-managed user:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<AdminUserMutationResponse>> {
  let body: AdminUsersMutationBody;

  try {
    body = (await request.json()) as AdminUsersMutationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const validActions: AdminUserMutationAction[] = [
    'update_profile',
    'send_password_reset',
    'send_email_verification',
    'suspend_account',
    'restore_account',
    'restrict_account',
    'delete_account',
  ];
  const action =
    typeof body.action === 'string' &&
    validActions.includes(body.action as AdminUserMutationAction)
      ? (body.action as Exclude<AdminUserMutationAction, 'create_user'>)
      : null;
  const role = parseRole(body.role);
  const userId = parseString(body.user_id);
  const email = parseString(body.email);

  if (!action) {
    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  }

  if (!userId) {
    return NextResponse.json({ error: 'user_id is required.' }, { status: 400 });
  }

  if (!role) {
    return NextResponse.json({ error: 'A valid role is required.' }, { status: 400 });
  }

  if (action === 'update_profile' && (!parseString(body.full_name) || !email)) {
    return NextResponse.json(
      { error: 'full_name and email are required.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    await mutateAdminUser({
      adminUserId: adminUser.id,
      action,
      userId,
      role,
      fullName: parseString(body.full_name),
      email,
      phoneNumber: parseString(body.phone_number),
      reason: parseString(body.reason),
      origin: request.nextUrl.origin,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin user actions:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
