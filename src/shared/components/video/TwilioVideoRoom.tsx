"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import styles from "@/src/shared/components/video/ConsultationVideoPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import type { AppointmentVideoTokenResult } from "@/src/shared/lib/videoConsultations";

type TwilioVideoRoomProps = {
  tokenEndpoint: string;
  expectedRoomName: string | null;
  sidePanelContent?: ReactNode;
};

type RoomState =
  | "idle"
  | "checking"
  | "connecting"
  | "connected"
  | "ended"
  | "error";

type AttachableTrack = {
  attach?: () => HTMLElement;
  detach?: () => HTMLElement[];
  stop?: () => void;
  isEnabled?: boolean;
  enable?: () => void;
  disable?: () => void;
};

type TrackPublication = {
  track?: AttachableTrack | null;
};

type TwilioParticipant = {
  tracks: Map<string, TrackPublication>;
  on: (event: string, listener: (track: AttachableTrack) => void) => void;
};

type TwilioRoomError = {
  code?: number;
  message?: string;
};

type TwilioRoom = {
  name: string;
  localParticipant: {
    tracks: Map<string, TrackPublication>;
    audioTracks: Map<string, TrackPublication>;
    videoTracks: Map<string, TrackPublication>;
  };
  participants: Map<string, TwilioParticipant>;
  on(
    event: "participantConnected" | "participantDisconnected",
    listener: (participant: TwilioParticipant) => void,
  ): void;
  on(event: "reconnecting", listener: (error: TwilioRoomError) => void): void;
  on(event: "reconnected", listener: () => void): void;
  on(
    event: "disconnected",
    listener: (room: TwilioRoom, error?: TwilioRoomError) => void,
  ): void;
  disconnect: () => void;
};

type PreviewPosition = {
  x: number;
  y: number;
};

const LOCAL_PREVIEW_WIDTH = 190;
const LOCAL_PREVIEW_HEIGHT = 132;
const LOCAL_PREVIEW_RIGHT_OFFSET = 18;
const LOCAL_PREVIEW_BOTTOM_OFFSET = 82;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getLocalPreviewBounds(stage: HTMLElement): PreviewPosition {
  return {
    x: Math.max(0, stage.clientWidth - LOCAL_PREVIEW_WIDTH),
    y: Math.max(0, stage.clientHeight - LOCAL_PREVIEW_HEIGHT),
  };
}

function getDefaultLocalPreviewPosition(stage: HTMLElement): PreviewPosition {
  const bounds = getLocalPreviewBounds(stage);

  return {
    x: clamp(
      stage.clientWidth - LOCAL_PREVIEW_WIDTH - LOCAL_PREVIEW_RIGHT_OFFSET,
      0,
      bounds.x,
    ),
    y: clamp(
      stage.clientHeight - LOCAL_PREVIEW_HEIGHT - LOCAL_PREVIEW_BOTTOM_OFFSET,
      0,
      bounds.y,
    ),
  };
}

function clampLocalPreviewPosition(
  stage: HTMLElement,
  position: PreviewPosition,
): PreviewPosition {
  const bounds = getLocalPreviewBounds(stage);

  return {
    x: clamp(position.x, 0, bounds.x),
    y: clamp(position.y, 0, bounds.y),
  };
}

function clearElement(element: HTMLElement | null): void {
  if (!element) {
    return;
  }

  while (element.firstChild) {
    element.firstChild.remove();
  }
}

function attachTrack(
  track: AttachableTrack,
  container: HTMLElement | null,
): void {
  if (!container || typeof track.attach !== "function") {
    return;
  }

  const element = track.attach();
  element.setAttribute("playsinline", "true");
  container.appendChild(element);
}

function detachTrack(track: AttachableTrack): void {
  if (typeof track.detach !== "function") {
    return;
  }

  for (const element of track.detach()) {
    element.remove();
  }
}

function stopLocalTracks(room: TwilioRoom | null): void {
  if (!room) {
    return;
  }

  for (const publication of room.localParticipant.tracks.values()) {
    const track = publication.track;

    if (!track) {
      continue;
    }

    detachTrack(track);
    track.stop?.();
  }
}

export default function TwilioVideoRoom({
  tokenEndpoint,
  expectedRoomName,
  sidePanelContent = null,
}: TwilioVideoRoomProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const localMediaRef = useRef<HTMLDivElement | null>(null);
  const remoteMediaRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<TwilioRoom | null>(null);
  const intentionalDisconnectRef = useRef(false);
  const dragOffsetRef = useRef<PreviewPosition | null>(null);
  const hasDraggedPreviewRef = useRef(false);
  const [roomState, setRoomState] = useState<RoomState>("idle");
  const [localPreviewPosition, setLocalPreviewPosition] =
    useState<PreviewPosition | null>(null);
  const [draggingPreview, setDraggingPreview] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    "Camera and microphone access starts only when you join.",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [remoteParticipantCount, setRemoteParticipantCount] = useState(0);

  useEffect(() => {
    return () => {
      intentionalDisconnectRef.current = true;
      stopLocalTracks(roomRef.current);
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    setLocalPreviewPosition((current) => {
      if (!current) {
        return getDefaultLocalPreviewPosition(stage);
      }

      return clampLocalPreviewPosition(stage, current);
    });
  }, []);

  useEffect(() => {
    function handleResize() {
      const stage = stageRef.current;

      if (!stage) {
        return;
      }

      setLocalPreviewPosition((current) => {
        if (!current) {
          return getDefaultLocalPreviewPosition(stage);
        }

        return hasDraggedPreviewRef.current
          ? clampLocalPreviewPosition(stage, current)
          : getDefaultLocalPreviewPosition(stage);
      });
    }

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  function attachParticipant(participant: TwilioParticipant): void {
    for (const publication of participant.tracks.values()) {
      if (publication.track) {
        attachTrack(publication.track, remoteMediaRef.current);
      }
    }

    participant.on("trackSubscribed", (track) => {
      attachTrack(track, remoteMediaRef.current);
    });
    participant.on("trackUnsubscribed", (track) => {
      detachTrack(track);
    });
  }

  function syncLocalTracks(room: TwilioRoom): void {
    clearElement(localMediaRef.current);

    for (const publication of room.localParticipant.videoTracks.values()) {
      if (publication.track) {
        attachTrack(publication.track, localMediaRef.current);
      }
    }
  }

  function resetRoomMedia(room: TwilioRoom | null): void {
    stopLocalTracks(room);
    clearElement(remoteMediaRef.current);
    clearElement(localMediaRef.current);
    setRemoteParticipantCount(0);
  }

  async function joinRoom(): Promise<void> {
    if (roomState === "connecting" || roomState === "connected") {
      return;
    }

    setRoomState("checking");
    setErrorMessage(null);
    setStatusMessage("Checking browser video support.");
    intentionalDisconnectRef.current = false;

    try {
      const Video = (await import("twilio-video")) as {
        connect: (
          token: string,
          options: {
            name: string;
            audio: boolean;
            video: { width: number };
          },
        ) => Promise<TwilioRoom>;
        isSupported: boolean;
      };

      if (!Video.isSupported) {
        throw new Error("This browser does not support Twilio Video.");
      }

      setRoomState("connecting");
      setStatusMessage("Preparing your secure video room.");

      const tokenResponse =
        await clientAuthedFetchJson<AppointmentVideoTokenResult>(
          tokenEndpoint,
          {
            method: "POST",
            defaultErrorMessage: "Could not prepare your video access.",
          },
        );
      const roomName = tokenResponse.room_name || expectedRoomName;

      if (!roomName) {
        throw new Error("The video room is not available yet.");
      }

      setStatusMessage("Requesting camera and microphone access.");

      const room = await Video.connect(tokenResponse.token, {
        name: roomName,
        audio: true,
        video: { width: 1280 },
      });

      roomRef.current = room;
      clearElement(remoteMediaRef.current);
      syncLocalTracks(room);
      setRemoteParticipantCount(room.participants.size);

      for (const participant of room.participants.values()) {
        attachParticipant(participant);
      }

      room.on("participantConnected", (participant) => {
        setRemoteParticipantCount((count) => count + 1);
        attachParticipant(participant);
      });
      room.on("participantDisconnected", () => {
        setRemoteParticipantCount((count) => Math.max(0, count - 1));
        clearElement(remoteMediaRef.current);

        for (const participant of room.participants.values()) {
          attachParticipant(participant);
        }
      });
      room.on("reconnecting", (error) => {
        if (roomRef.current !== room) {
          return;
        }

        setRoomState("connecting");
        setErrorMessage(null);
        setStatusMessage(
          error.message
            ? `Connection interrupted: ${error.message} Reconnecting...`
            : "Connection interrupted. Reconnecting...",
        );
      });
      room.on("reconnected", () => {
        if (roomRef.current !== room) {
          return;
        }

        setRoomState("connected");
        setErrorMessage(null);
        setStatusMessage(`Reconnected to ${room.name}.`);
      });
      room.on("disconnected", (disconnectedRoom, error) => {
        if (roomRef.current !== disconnectedRoom) {
          return;
        }

        const intentional = intentionalDisconnectRef.current;
        intentionalDisconnectRef.current = false;
        resetRoomMedia(disconnectedRoom);
        roomRef.current = null;

        if (intentional) {
          setRoomState("ended");
          setErrorMessage(null);
          setStatusMessage("You left the video consultation.");
          return;
        }

        const errorCode = error?.code ? ` (Twilio ${error.code})` : "";
        setRoomState("error");
        setErrorMessage(
          `${error?.message || "The video connection ended unexpectedly."}${errorCode}`,
        );
        setStatusMessage("Connection lost. You can rejoin the consultation.");
      });

      setRoomState("connected");
      setStatusMessage(`Connected to ${room.name}.`);
    } catch (error) {
      setRoomState("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while joining the video consultation.",
      );
      setStatusMessage("Video consultation could not be started.");
      intentionalDisconnectRef.current = true;
      resetRoomMedia(roomRef.current);
      roomRef.current?.disconnect();
      roomRef.current = null;
    }
  }

  function leaveRoom(): void {
    const room = roomRef.current;
    intentionalDisconnectRef.current = true;
    resetRoomMedia(room);
    room?.disconnect();
    roomRef.current = null;
    setRoomState("ended");
    setErrorMessage(null);
    setStatusMessage("You left the video consultation.");
  }

  function toggleAudio(): void {
    const nextEnabled = !audioEnabled;

    for (const publication of roomRef.current?.localParticipant.audioTracks.values() ??
      []) {
      if (nextEnabled) {
        publication.track?.enable?.();
      } else {
        publication.track?.disable?.();
      }
    }

    setAudioEnabled(nextEnabled);
  }

  function toggleVideo(): void {
    const nextEnabled = !videoEnabled;

    for (const publication of roomRef.current?.localParticipant.videoTracks.values() ??
      []) {
      if (nextEnabled) {
        publication.track?.enable?.();
      } else {
        publication.track?.disable?.();
      }
    }

    setVideoEnabled(nextEnabled);
  }

  function startPreviewDrag(event: React.PointerEvent<HTMLDivElement>): void {
    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const previewPosition =
      localPreviewPosition ?? getDefaultLocalPreviewPosition(stage);

    dragOffsetRef.current = {
      x: event.clientX - stageRect.left - previewPosition.x,
      y: event.clientY - stageRect.top - previewPosition.y,
    };
    setDraggingPreview(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePreview(event: React.PointerEvent<HTMLDivElement>): void {
    const stage = stageRef.current;
    const dragOffset = dragOffsetRef.current;

    if (!stage || !dragOffset) {
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    hasDraggedPreviewRef.current = true;
    setLocalPreviewPosition(
      clampLocalPreviewPosition(stage, {
        x: event.clientX - stageRect.left - dragOffset.x,
        y: event.clientY - stageRect.top - dragOffset.y,
      }),
    );
  }

  function stopPreviewDrag(event: React.PointerEvent<HTMLDivElement>): void {
    dragOffsetRef.current = null;
    setDraggingPreview(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const connected = roomState === "connected";
  const busy = roomState === "checking" || roomState === "connecting";

  return (
    <section className={styles.roomPanel} aria-label="Video consultation room">
      <div className={styles.stage}>
        <div className={styles.mediaStage} ref={stageRef}>
          <div className={styles.remoteMedia} ref={remoteMediaRef} />
          {!connected || remoteParticipantCount === 0 ? (
            <div className={styles.waitingState}>
              <h2>
                {connected
                  ? "Waiting for the other participant"
                  : "Ready when you are"}
              </h2>
              <p>{statusMessage}</p>
            </div>
          ) : null}
          <div
            className={`${styles.localMedia} ${
              connected ? "" : styles.localMediaHidden
            } ${draggingPreview ? styles.localMediaDragging : ""}`.trim()}
            ref={localMediaRef}
            aria-label="Your camera preview"
            onPointerDown={startPreviewDrag}
            onPointerMove={movePreview}
            onPointerUp={stopPreviewDrag}
            onPointerCancel={stopPreviewDrag}
            style={
              localPreviewPosition
                ? {
                    left: `${localPreviewPosition.x}px`,
                    top: `${localPreviewPosition.y}px`,
                  }
                : undefined
            }
          />
        </div>
        <div className={styles.controls}>
          {!connected ? (
            <button
              className={styles.primaryButton}
              type="button"
              onClick={() => {
                void joinRoom();
              }}
              disabled={busy}
            >
              {busy
                ? "Connecting..."
                : roomState === "ended" || roomState === "error"
                  ? "Rejoin"
                  : "Join call"}
            </button>
          ) : (
            <>
              <button
                className={styles.controlButton}
                type="button"
                onClick={toggleAudio}
              >
                {audioEnabled ? "Mute" : "Unmute"}
              </button>
              <button
                className={styles.controlButton}
                type="button"
                onClick={toggleVideo}
              >
                {videoEnabled ? "Stop camera" : "Start camera"}
              </button>
              <button
                className={styles.dangerButton}
                type="button"
                onClick={leaveRoom}
              >
                Leave
              </button>
            </>
          )}
        </div>
      </div>

      <aside className={styles.sidePanel}>
        <span className={styles.statusPill}>
          {connected ? "Connected" : busy ? "Connecting" : "Not connected"}
        </span>
        <h2 className={styles.sideTitle}>Private SheHealy video room</h2>
        <p className={styles.sideBody}>
          Your browser may ask for camera and microphone permission. Leave ends
          the connection on this device.
        </p>
        {sidePanelContent}
        {errorMessage ? (
          <p className={styles.errorText}>{errorMessage}</p>
        ) : null}
      </aside>
    </section>
  );
}
