import { NextResponse } from 'next/server';

import { isLegalContentApproved } from '@/src/shared/lib/legalContent';

export function proxy() {
  if (!isLegalContentApproved(process.env)) {
    return new NextResponse(null, { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/privacy',
    '/terms',
    '/refunds',
    '/ai-consent',
    '/donation-policy',
  ],
};
