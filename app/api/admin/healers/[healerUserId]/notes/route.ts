import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import { createAdminNote } from '@/src/features/admin/lib/adminPortal';
import type { AdminNoteRecord } from '@/src/features/admin/lib/adminHealers';

type RouteContext = {
  params: Promise<{
    healerUserId: string;
  }>;
};

type AdminHealerNoteResponse = { note: AdminNoteRecord } | { error: string };

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminHealerNoteResponse>> {
  let body: {
    note_text?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    const { healerUserId } = await context.params;

    if (!healerUserId?.trim()) {
      return NextResponse.json(
        { error: 'healerUserId is required.' },
        { status: 400 }
      );
    }

    if (typeof body.note_text !== 'string' || !body.note_text.trim()) {
      return NextResponse.json({ error: 'note_text is required.' }, { status: 400 });
    }

    const note = await createAdminNote({
      adminUserId: adminUser.id,
      entityType: 'doctor',
      entityId: healerUserId.trim(),
      noteText: body.note_text,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating admin healer note:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
