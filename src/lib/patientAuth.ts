import type { User } from '@supabase/supabase-js';

import { supabaseServer } from '@/lib/supabase-server';

export class PatientAuthError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'PatientAuthError';
    this.statusCode = statusCode;
  }
}

export type PatientProfileRecord = {
  user_id: string;
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  created_at?: string;
};

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Supabase request timed out.'));
      }, timeoutMs);
    }),
  ]);
}

function getBearerToken(request: Request): string | null {
  const authorizationHeader = request.headers.get('authorization');

  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export async function getAuthenticatedUserFromRequest(
  request: Request
): Promise<User | null> {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return null;
  }

  const { data, error } = await withTimeout(
    supabaseServer.auth.getUser(accessToken),
    8000
  );

  if (error) {
    throw new PatientAuthError(
      error.message || 'Your session is invalid or expired.',
      401
    );
  }

  return data.user ?? null;
}

export async function requireAuthenticatedUserFromRequest(
  request: Request
): Promise<User> {
  const user = await getAuthenticatedUserFromRequest(request);

  if (!user) {
    throw new PatientAuthError('Please sign in to continue.', 401);
  }

  return user;
}

export async function getPatientProfileByUserId(
  userId: string
): Promise<PatientProfileRecord | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('patient_profiles')
        .select('user_id, consent_to_ai, consent_to_data_processing, created_at')
        .eq('user_id', userId)
        .maybeSingle<PatientProfileRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load the patient profile.');
  }

  return data ?? null;
}

export async function upsertPatientProfile(params: {
  userId: string;
  consentToAi: boolean;
  consentToDataProcessing: boolean;
}): Promise<PatientProfileRecord> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('patient_profiles')
        .upsert(
          {
            user_id: params.userId,
            consent_to_ai: params.consentToAi,
            consent_to_data_processing: params.consentToDataProcessing,
          },
          {
            onConflict: 'user_id',
          }
        )
        .select('user_id, consent_to_ai, consent_to_data_processing, created_at')
        .single<PatientProfileRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save the patient profile.');
  }

  return data;
}

export async function updatePatientUserMetadata(params: {
  userId: string;
  fullName?: string | null;
}): Promise<void> {
  const normalizedFullName = params.fullName?.trim();

  if (!normalizedFullName) {
    return;
  }

  const { data: currentUser, error: currentUserError } = await withTimeout(
    supabaseServer.auth.admin.getUserById(params.userId),
    8000
  );

  if (currentUserError) {
    throw new Error(currentUserError.message || 'Failed to load the auth user.');
  }

  const existingMetadata =
    currentUser.user?.user_metadata && typeof currentUser.user.user_metadata === 'object'
      ? currentUser.user.user_metadata
      : {};

  const { error: updateError } = await withTimeout(
    supabaseServer.auth.admin.updateUserById(params.userId, {
      user_metadata: {
        ...existingMetadata,
        full_name: normalizedFullName,
      },
    }),
    8000
  );

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update the auth profile.');
  }
}
