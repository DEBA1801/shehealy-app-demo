import { NextRequest, NextResponse } from 'next/server';

import {
  buildAdminDisabledResponse,
  type AdminDisabledResponse,
} from '@/src/features/admin/lib/adminDisabled';

export async function GET(_request: NextRequest): Promise<NextResponse<AdminDisabledResponse>> {
  return buildAdminDisabledResponse();
}

export async function POST(_request: NextRequest): Promise<NextResponse<AdminDisabledResponse>> {
  return buildAdminDisabledResponse();
}

export async function PATCH(_request: NextRequest): Promise<NextResponse<AdminDisabledResponse>> {
  return buildAdminDisabledResponse();
}

export async function PUT(_request: NextRequest): Promise<NextResponse<AdminDisabledResponse>> {
  return buildAdminDisabledResponse();
}

export async function DELETE(
  _request: NextRequest,
): Promise<NextResponse<AdminDisabledResponse>> {
  return buildAdminDisabledResponse();
}
