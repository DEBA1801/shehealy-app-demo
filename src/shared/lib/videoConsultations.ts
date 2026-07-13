export type AppointmentVideoRole = 'healie' | 'healer';

export type AppointmentVideoStatus =
  | 'payment_pending'
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'payment_failed'
  | 'payment_expired';

export type AppointmentVideoMode = 'chat' | 'voice' | 'video' | 'in_person';

export type AppointmentVideoBlockedReason =
  | 'not_video_appointment'
  | 'payment_pending'
  | 'payment_failed'
  | 'payment_expired'
  | 'appointment_cancelled'
  | 'appointment_missed'
  | 'appointment_ended'
  | 'appointment_not_ready';

export type VideoConsultationAppointment = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  mode: AppointmentVideoMode;
  status: AppointmentVideoStatus;
  starts_at: string;
  ends_at: string | null;
};

export type AppointmentVideoAccessState = {
  available: boolean;
  can_join: boolean;
  blocked_reason: AppointmentVideoBlockedReason | null;
  join_path: string | null;
  room_name: string | null;
};

export type AppointmentVideoRoomStatus = 'pending' | 'created' | 'failed' | 'closed';

export type AppointmentVideoRoomRecord = {
  id: string;
  appointment_id: string;
  healie_user_id: string;
  healer_user_id: string;
  provider: 'twilio';
  room_name: string;
  room_sid: string | null;
  room_status: AppointmentVideoRoomStatus;
  created_for_status: string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type AppointmentVideoTokenResult = {
  token: string;
  room_name: string;
  expires_at: string;
};

type JoinabilityResult =
  | {
      joinable: true;
    }
  | {
      joinable: false;
      reason: AppointmentVideoBlockedReason;
    };

type EnvMap = Partial<
  Record<'TWILIO_ACCOUNT_SID' | 'TWILIO_API_KEY_SID' | 'TWILIO_API_KEY_SECRET', string>
>;

type TwilioAccessTokenInstance = {
  addGrant: (grant: unknown) => void;
  toJwt: () => string;
};

type TwilioAccessTokenConstructor = {
  new (
    accountSid: string,
    apiKeySid: string,
    apiKeySecret: string,
    options: { identity: string; ttl: number }
  ): TwilioAccessTokenInstance;
  VideoGrant: new (params: { room: string }) => unknown;
};

type TwilioRoomInstance = {
  sid?: string;
  status?: string;
};

type TwilioVideoRoomsClient = {
  (roomSidOrName: string): {
    fetch: () => Promise<TwilioRoomInstance>;
  };
  create: (params: Record<string, unknown>) => Promise<TwilioRoomInstance>;
};

const TWILIO_MAX_TOKEN_TTL_SECONDS = 24 * 60 * 60;

function getTimestampMs(value: string | null | undefined): number {
  if (!value) {
    return Number.NaN;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : Number.NaN;
}

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown Twilio Video error.';
}

function normalizeAppointmentId(appointmentId: string): string {
  return appointmentId.trim();
}

function hasAppointmentEndTimePassed(params: {
  appointment: Pick<VideoConsultationAppointment, 'ends_at'>;
  nowMs?: number;
}): boolean {
  const endsAtMs = getTimestampMs(params.appointment.ends_at);

  return (
    Number.isFinite(endsAtMs) && (params.nowMs ?? Date.now()) > endsAtMs
  );
}

export function buildAppointmentVideoRoomName(appointmentId: string): string {
  return `shehealy-appt-${normalizeAppointmentId(appointmentId)}`;
}

export function isTwilioRoomReusable(status: string | null | undefined): boolean {
  return status === 'in-progress';
}

export function getAppointmentVideoJoinPath(params: {
  appointmentId: string;
  role: AppointmentVideoRole;
}): string {
  const basePath =
    params.role === 'healer'
      ? '/healer/consultations'
      : '/healie/consultations';

  return `${basePath}/${encodeURIComponent(normalizeAppointmentId(params.appointmentId))}/video`;
}

export function isAppointmentVideoJoinable(params: {
  appointment: VideoConsultationAppointment;
  nowMs?: number;
}): JoinabilityResult {
  const { appointment } = params;

  if (appointment.mode !== 'video') {
    return {
      joinable: false,
      reason: 'not_video_appointment',
    };
  }

  switch (appointment.status) {
    case 'confirmed':
      if (
        hasAppointmentEndTimePassed({
          appointment,
          nowMs: params.nowMs,
        })
      ) {
        return {
          joinable: false,
          reason: 'appointment_ended',
        };
      }

      return { joinable: true };
    case 'completed':
      return {
        joinable: false,
        reason: 'appointment_ended',
      };
    case 'requested':
      return {
        joinable: false,
        reason: 'appointment_not_ready',
      };
    case 'payment_pending':
      return {
        joinable: false,
        reason: 'payment_pending',
      };
    case 'payment_failed':
      return {
        joinable: false,
        reason: 'payment_failed',
      };
    case 'payment_expired':
      return {
        joinable: false,
        reason: 'payment_expired',
      };
    case 'cancelled':
      return {
        joinable: false,
        reason: 'appointment_cancelled',
      };
    case 'no_show':
      return {
        joinable: false,
        reason: 'appointment_missed',
      };
    default:
      return {
        joinable: false,
        reason: 'appointment_not_ready',
      };
  }
}

export function getVideoAccessStateForAppointment(params: {
  appointment: VideoConsultationAppointment;
  role: AppointmentVideoRole;
  nowMs?: number;
}): AppointmentVideoAccessState {
  const joinability = isAppointmentVideoJoinable({
    appointment: params.appointment,
    nowMs: params.nowMs,
  });

  if (!joinability.joinable) {
    return {
      available: false,
      can_join: false,
      blocked_reason: joinability.reason,
      join_path: null,
      room_name: null,
    };
  }

  return {
    available: true,
    can_join: true,
    blocked_reason: null,
    join_path: getAppointmentVideoJoinPath({
      appointmentId: params.appointment.id,
      role: params.role,
    }),
    room_name: buildAppointmentVideoRoomName(params.appointment.id),
  };
}

export function getVideoTokenTtlSeconds(params: {
  appointment: Pick<VideoConsultationAppointment, 'ends_at' | 'starts_at'>;
  nowMs?: number;
}): number {
  const nowMs = params.nowMs ?? Date.now();
  const endsAtMs = getTimestampMs(params.appointment.ends_at);
  const startsAtMs = getTimestampMs(params.appointment.starts_at);
  const fallbackEndMs = Number.isFinite(startsAtMs)
    ? startsAtMs + 60 * 60_000
    : nowMs;
  const endMs = Number.isFinite(endsAtMs) ? endsAtMs : fallbackEndMs;
  const ttlSeconds = Math.max(1, Math.ceil((endMs - nowMs) / 1000));

  return Math.min(TWILIO_MAX_TOKEN_TTL_SECONDS, ttlSeconds);
}

export function shouldAttemptVideoRoomCreationForAppointment(
  appointment: VideoConsultationAppointment
): boolean {
  return isAppointmentVideoJoinable({ appointment }).joinable;
}

export function getConsultationUrlPathForAppointment(params: {
  appointment: VideoConsultationAppointment;
  role: AppointmentVideoRole;
}): string {
  const basePath =
    params.role === 'healer'
      ? '/healer/consultations'
      : '/healie/consultations';
  const appointmentPath = `${basePath}/${encodeURIComponent(params.appointment.id)}`;

  return shouldAttemptVideoRoomCreationForAppointment(params.appointment)
    ? `${appointmentPath}/video`
    : appointmentPath;
}

export function assertTwilioVideoConfiguration(
  env: EnvMap | NodeJS.ProcessEnv = process.env
): {
  accountSid: string;
  apiKeySid: string;
  apiKeySecret: string;
} {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const apiKeySid = env.TWILIO_API_KEY_SID?.trim();
  const apiKeySecret = env.TWILIO_API_KEY_SECRET?.trim();

  if (!accountSid) {
    throw new Error('Missing env var: TWILIO_ACCOUNT_SID');
  }

  if (!apiKeySid) {
    throw new Error('Missing env var: TWILIO_API_KEY_SID');
  }

  if (!apiKeySecret) {
    throw new Error('Missing env var: TWILIO_API_KEY_SECRET');
  }

  return {
    accountSid,
    apiKeySid,
    apiKeySecret,
  };
}

async function getServerDependencies() {
  const [{ supabaseServer }, { withTimeout }] = await Promise.all([
    import('@/lib/supabase-server'),
    import('@/lib/withTimeout'),
  ]);

  return {
    supabaseServer,
    withTimeout,
  };
}

async function loadVideoConsultationAppointment(
  appointmentId: string
): Promise<VideoConsultationAppointment | null> {
  const { supabaseServer, withTimeout } = await getServerDependencies();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointments')
        .select('id, healie_user_id, healer_user_id:healer_user_id, starts_at, ends_at, mode, status')
        .eq('id', appointmentId)
        .maybeSingle<VideoConsultationAppointment>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment video access.');
  }

  return data ?? null;
}

async function getAppointmentVideoRoomByAppointmentId(
  appointmentId: string
): Promise<AppointmentVideoRoomRecord | null> {
  const { supabaseServer, withTimeout } = await getServerDependencies();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_video_rooms')
        .select(
          'id, appointment_id, healie_user_id, healer_user_id, provider, room_name, room_sid, room_status, created_for_status, last_error, created_at, updated_at'
        )
        .eq('appointment_id', appointmentId)
        .maybeSingle<AppointmentVideoRoomRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load appointment video room.');
  }

  return data ?? null;
}

async function getTwilioVideoRoomsClient(): Promise<TwilioVideoRoomsClient> {
  const config = assertTwilioVideoConfiguration();
  const twilioModule = (await import('twilio')) as {
    default?: (
      username: string,
      password: string,
      options: { accountSid: string }
    ) => {
      video: {
        v1: {
          rooms: TwilioVideoRoomsClient;
        };
      };
    };
  };
  const createClient = twilioModule.default;

  if (!createClient) {
    throw new Error('Twilio SDK is not available.');
  }

  const client = createClient(config.apiKeySid, config.apiKeySecret, {
    accountSid: config.accountSid,
  });

  return client.video.v1.rooms;
}

function isTwilioRoomNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as { code?: unknown; status?: unknown };

  return candidate.status === 404 || candidate.code === 20404;
}

async function fetchTwilioRoom(
  rooms: TwilioVideoRoomsClient,
  roomSidOrName: string
): Promise<TwilioRoomInstance | null> {
  try {
    return await rooms(roomSidOrName).fetch();
  } catch (error) {
    if (isTwilioRoomNotFoundError(error)) {
      return null;
    }

    throw error;
  }
}

async function createTwilioRoom(
  rooms: TwilioVideoRoomsClient,
  roomName: string
): Promise<TwilioRoomInstance> {
  return rooms.create({
    uniqueName: roomName,
    type: 'group',
    maxParticipants: 2,
    recordParticipantsOnConnect: false,
  });
}

async function getOrCreateActiveTwilioRoom(params: {
  existingRoom: AppointmentVideoRoomRecord | null;
  roomName: string;
}): Promise<TwilioRoomInstance> {
  const rooms = await getTwilioVideoRoomsClient();

  if (params.existingRoom?.room_sid) {
    const storedRoom = await fetchTwilioRoom(rooms, params.existingRoom.room_sid);

    if (storedRoom && isTwilioRoomReusable(storedRoom.status)) {
      return storedRoom;
    }
  }

  const activeRoom = await fetchTwilioRoom(rooms, params.roomName);

  if (activeRoom && isTwilioRoomReusable(activeRoom.status)) {
    return activeRoom;
  }

  try {
    return await createTwilioRoom(rooms, params.roomName);
  } catch (creationError) {
    // A healer and healie can request a replacement simultaneously. The winner
    // creates the room; the other request reuses that same active room.
    const concurrentlyCreatedRoom = await fetchTwilioRoom(rooms, params.roomName);

    if (
      concurrentlyCreatedRoom &&
      isTwilioRoomReusable(concurrentlyCreatedRoom.status)
    ) {
      return concurrentlyCreatedRoom;
    }

    throw creationError;
  }
}

async function upsertAppointmentVideoRoom(params: {
  appointment: VideoConsultationAppointment;
  roomName: string;
  roomSid: string | null;
  roomStatus: AppointmentVideoRoomStatus;
  lastError?: string | null;
}): Promise<AppointmentVideoRoomRecord> {
  const { supabaseServer, withTimeout } = await getServerDependencies();
  const nowIso = new Date().toISOString();
  const payload = {
    appointment_id: params.appointment.id,
    healie_user_id: params.appointment.healie_user_id,
    healer_user_id: params.appointment.healer_user_id,
    provider: 'twilio',
    room_name: params.roomName,
    room_sid: params.roomSid,
    room_status: params.roomStatus,
    created_for_status: params.appointment.status,
    last_error: params.lastError ?? null,
    updated_at: nowIso,
  };
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('appointment_video_rooms')
        .upsert(payload, { onConflict: 'appointment_id' })
        .select(
          'id, appointment_id, healie_user_id, healer_user_id, provider, room_name, room_sid, room_status, created_for_status, last_error, created_at, updated_at'
        )
        .single<AppointmentVideoRoomRecord>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save appointment video room.');
  }

  return data;
}

export async function ensureAppointmentVideoRoom(
  appointmentId: string
): Promise<AppointmentVideoRoomRecord> {
  const normalizedAppointmentId = normalizeAppointmentId(appointmentId);
  const appointment = await loadVideoConsultationAppointment(normalizedAppointmentId);

  if (!appointment) {
    throw new Error('appointment_id was not found.');
  }

  if (!shouldAttemptVideoRoomCreationForAppointment(appointment)) {
    throw new Error('This appointment is not eligible for video access.');
  }

  const existingRoom = await getAppointmentVideoRoomByAppointmentId(appointment.id);

  const roomName = existingRoom?.room_name ?? buildAppointmentVideoRoomName(appointment.id);

  try {
    const twilioRoom = await getOrCreateActiveTwilioRoom({
      existingRoom,
      roomName,
    });
    return await upsertAppointmentVideoRoom({
      appointment,
      roomName,
      roomSid: twilioRoom.sid ?? null,
      roomStatus: 'created',
      lastError: null,
    });
  } catch (error) {
    return upsertAppointmentVideoRoom({
      appointment,
      roomName,
      roomSid: existingRoom?.room_sid ?? null,
      roomStatus: 'failed',
      lastError: getSafeErrorMessage(error),
    });
  }
}

export async function getAppointmentVideoAccessForUser(params: {
  appointmentId: string;
  userId: string;
  role: AppointmentVideoRole;
}): Promise<AppointmentVideoAccessState> {
  const appointment = await loadVideoConsultationAppointment(params.appointmentId);

  if (!appointment) {
    throw new Error('appointment_id was not found.');
  }

  if (params.role === 'healie' && appointment.healie_user_id !== params.userId) {
    throw new Error('appointment_id was not found.');
  }

  if (
    (params.role === 'healer') &&
    appointment.healer_user_id !== params.userId
  ) {
    throw new Error('appointment_id was not found.');
  }

  return getVideoAccessStateForAppointment({
    appointment,
    role: params.role,
  });
}

export async function createAppointmentVideoToken(params: {
  appointmentId: string;
  userId: string;
  role: AppointmentVideoRole;
}): Promise<AppointmentVideoTokenResult> {
  const appointment = await loadVideoConsultationAppointment(params.appointmentId);

  if (!appointment) {
    throw new Error('appointment_id was not found.');
  }

  if (params.role === 'healie' && appointment.healie_user_id !== params.userId) {
    throw new Error('appointment_id was not found.');
  }

  if (
    (params.role === 'healer') &&
    appointment.healer_user_id !== params.userId
  ) {
    throw new Error('appointment_id was not found.');
  }

  const joinability = isAppointmentVideoJoinable({ appointment });

  if (!joinability.joinable) {
    throw new Error(`Video access is not available: ${joinability.reason}`);
  }

  const room = await ensureAppointmentVideoRoom(appointment.id);
  const config = assertTwilioVideoConfiguration();
  const ttlSeconds = getVideoTokenTtlSeconds({ appointment });
  const twilioModule = (await import('twilio')) as {
    jwt?: {
      AccessToken?: TwilioAccessTokenConstructor;
    };
    default?: {
      jwt?: {
        AccessToken?: TwilioAccessTokenConstructor;
      };
    };
  };
  const AccessToken =
    twilioModule.jwt?.AccessToken ?? twilioModule.default?.jwt?.AccessToken;
  const VideoGrant = AccessToken?.VideoGrant;

  if (!AccessToken || !VideoGrant) {
    throw new Error('Twilio Video token support is not available.');
  }

  const identity = `${params.role}:${params.userId}`;
  const token = new AccessToken(
    config.accountSid,
    config.apiKeySid,
    config.apiKeySecret,
    {
      identity,
      ttl: ttlSeconds,
    }
  );

  token.addGrant(new VideoGrant({ room: room.room_name }));

  return {
    token: token.toJwt(),
    room_name: room.room_name,
    expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  };
}
