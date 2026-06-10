import { NextResponse } from 'next/server';

import { createHealerProfilePhotoSignedUrl } from '@/src/features/healer/lib/healerPhotos';
import { getVerifiedHealerProfilePhotoPath } from '@/src/shared/lib/doctors';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    doctorId: string;
  }>;
};

function withNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set(
    'Cache-Control',
    'no-store, no-cache, max-age=0, must-revalidate'
  );
  response.headers.set('Pragma', 'no-cache');

  return response;
}

export async function GET(_request: Request, context: RouteContext): Promise<NextResponse> {
  try {
    const { doctorId } = await context.params;
    const trimmedHealerId = doctorId.trim();

    if (!trimmedHealerId) {
      return withNoStoreHeaders(
        NextResponse.json({ error: 'doctorId is required.' }, { status: 400 })
      );
    }

    const photoPath = await getVerifiedHealerProfilePhotoPath(trimmedHealerId);

    if (!photoPath) {
      return withNoStoreHeaders(
        NextResponse.json({ error: 'Healer photo was not found.' }, { status: 404 })
      );
    }

    const signedPhotoUrl = await createHealerProfilePhotoSignedUrl(photoPath);

    if (!signedPhotoUrl) {
      return withNoStoreHeaders(
        NextResponse.json({ error: 'Healer photo is unavailable.' }, { status: 404 })
      );
    }

    return withNoStoreHeaders(NextResponse.redirect(signedPhotoUrl, 302));
  } catch (error) {
    console.error('Unexpected error while loading doctor photo:', error);

    return withNoStoreHeaders(
      NextResponse.json(
        { error: error instanceof Error ? error.message : 'Internal server error.' },
        { status: 500 }
      )
    );
  }
}
