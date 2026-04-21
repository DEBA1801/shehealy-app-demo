import { NextResponse } from 'next/server';

export type AdminDisabledResponse = {
  error: string;
};

export function buildAdminDisabledResponse(): NextResponse<AdminDisabledResponse> {
  return NextResponse.json(
    {
      error: 'The admin workspace is being rebuilt and this endpoint is currently disabled.',
    },
    { status: 410 },
  );
}
