import { Buffer } from 'node:buffer';

import { NextRequest, NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  createHealerProfilePhotoSignedUrl,
  HEALER_PROFILE_PHOTO_BUCKET,
  getHealerPhotoExtension,
  getHealerProfilePhotoPath,
  getHealerProfilePhotoVariantPaths,
  isAllowedHealerPhotoMimeType,
  MAX_HEALER_PROFILE_PHOTO_BYTES,
  evictHealerProfilePhotoSignedUrls,
} from '@/src/features/healer/lib/healerPhotos';

type HealerPhotoUploadResponse =
  | {
      success: true;
      photo_path: string;
      photo_url: string;
    }
  | {
      error: string;
    };

export async function POST(
  request: NextRequest
): Promise<NextResponse<HealerPhotoUploadResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please choose a photo to upload.' }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: 'The selected file is empty.' }, { status: 400 });
    }

    if (file.size > MAX_HEALER_PROFILE_PHOTO_BYTES) {
      return NextResponse.json(
        { error: 'Profile photos must be 2 MB or smaller.' },
        { status: 400 }
      );
    }

    const mimeType = file.type.toLowerCase();

    if (!isAllowedHealerPhotoMimeType(mimeType)) {
      return NextResponse.json(
        { error: 'Please upload a JPG, PNG, or WebP image.' },
        { status: 400 }
      );
    }

    const extension = getHealerPhotoExtension(mimeType);
    const photoPath = getHealerProfilePhotoPath({
      userId: user.id,
      extension,
    });

    evictHealerProfilePhotoSignedUrls(user.id);

    await supabaseServer.storage
      .from(HEALER_PROFILE_PHOTO_BUCKET)
      .remove(getHealerProfilePhotoVariantPaths(user.id));

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await supabaseServer.storage
      .from(HEALER_PROFILE_PHOTO_BUCKET)
      .upload(photoPath, fileBuffer, {
        cacheControl: '3600',
        contentType: mimeType,
        upsert: true,
      });

    if (uploadError) {
      throw new Error(uploadError.message || 'Failed to upload the profile photo.');
    }

    const photoUrl = await createHealerProfilePhotoSignedUrl(photoPath);

    if (!photoUrl) {
      throw new Error('The photo uploaded, but the preview URL could not be created.');
    }

    return NextResponse.json(
      {
        success: true,
        photo_path: photoPath,
        photo_url: photoUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Unexpected error while uploading healer photo:', error);

    if (error instanceof HealerAuthError) {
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
