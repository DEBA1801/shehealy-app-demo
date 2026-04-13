import { Buffer } from 'node:buffer';

import { NextRequest, NextResponse } from 'next/server';

import { supabaseServer } from '@/lib/supabase-server';
import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
} from '@/src/features/patient/lib/patientAuth';
import {
  createPatientProfilePhotoSignedUrl,
  getPatientPhotoExtension,
  getPatientProfilePhotoPath,
  getPatientProfilePhotoVariantPaths,
  isAllowedPatientPhotoMimeType,
  MAX_PATIENT_PROFILE_PHOTO_BYTES,
  PATIENT_PROFILE_PHOTO_BUCKET,
} from '@/src/features/patient/lib/patientPhotos';

type PatientPhotoUploadResponse =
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
): Promise<NextResponse<PatientPhotoUploadResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please choose a photo to upload.' }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: 'The selected file is empty.' }, { status: 400 });
    }

    if (file.size > MAX_PATIENT_PROFILE_PHOTO_BYTES) {
      return NextResponse.json(
        { error: 'Profile photos must be 2 MB or smaller.' },
        { status: 400 }
      );
    }

    const mimeType = file.type.toLowerCase();

    if (!isAllowedPatientPhotoMimeType(mimeType)) {
      return NextResponse.json(
        { error: 'Please upload a JPG, PNG, or WebP image.' },
        { status: 400 }
      );
    }

    const extension = getPatientPhotoExtension(mimeType);
    const photoPath = getPatientProfilePhotoPath({
      userId: user.id,
      extension,
    });

    await supabaseServer.storage
      .from(PATIENT_PROFILE_PHOTO_BUCKET)
      .remove(getPatientProfilePhotoVariantPaths(user.id));

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await supabaseServer.storage
      .from(PATIENT_PROFILE_PHOTO_BUCKET)
      .upload(photoPath, fileBuffer, {
        cacheControl: '3600',
        contentType: mimeType,
        upsert: true,
      });

    if (uploadError) {
      throw new Error(uploadError.message || 'Failed to upload the profile photo.');
    }

    const photoUrl = await createPatientProfilePhotoSignedUrl(photoPath);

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
    console.error('Unexpected error while uploading patient photo:', error);

    if (error instanceof PatientAuthError) {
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
