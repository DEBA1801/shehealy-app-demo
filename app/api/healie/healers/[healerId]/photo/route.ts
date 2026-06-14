import { NextResponse } from 'next/server';

import { createHealerProfilePhotoSignedUrl } from '@/src/features/healer/lib/healerPhotos';
import {
  getVerifiedHealerProfilePhotoPath,
  getHealerProfilePhotoPathBySlug,
} from '@/src/shared/lib/healers';
import { getAccessTokenFromRequestCookies } from '@/src/shared/lib/serverSupabaseSession';
import { getAuthAccountType } from '@/src/shared/lib/authAccountType';
import { supabaseServer } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    healerId: string;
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
    const { healerId } = await context.params;
    const trimmedHealerId = healerId.trim();

    if (!trimmedHealerId) {
      return withNoStoreHeaders(
        NextResponse.json({ error: 'healerId is required.' }, { status: 400 })
      );
    }

    let photoPath = await getVerifiedHealerProfilePhotoPath(trimmedHealerId);

    if (!photoPath) {
      let hasAccess = false;
      try {
        const accessToken = await getAccessTokenFromRequestCookies();
        if (accessToken) {
          const { data } = await supabaseServer.auth.getUser(accessToken);
          if (data?.user) {
            const accountType = getAuthAccountType(data.user);
            if (accountType === 'admin') {
              hasAccess = true;
            } else if (accountType === 'healer') {
              const { data: profile } = await supabaseServer
                .from('healer_profiles')
                .select('user_id')
                .eq('slug', trimmedHealerId)
                .maybeSingle();
              if (profile && profile.user_id === data.user.id) {
                hasAccess = true;
              }
            }
          }
        }
      } catch (authError) {
        console.error('Error during fallback photo auth check:', authError);
      }

      if (hasAccess) {
        photoPath = await getHealerProfilePhotoPathBySlug(trimmedHealerId);
      }
    }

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
    console.error('Unexpected error while loading healer photo:', error);

    return withNoStoreHeaders(
      NextResponse.json(
        { error: error instanceof Error ? error.message : 'Internal server error.' },
        { status: 500 }
      )
    );
  }
}
