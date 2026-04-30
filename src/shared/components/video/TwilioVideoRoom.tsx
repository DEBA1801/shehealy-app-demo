"use client";

import { useEffect, useRef, useState } from "react";

import styles from "@/src/shared/components/video/ConsultationVideoPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import type { AppointmentVideoTokenResult } from "@/src/shared/lib/videoConsultations";

type TwilioVideoRoomProps = {
  tokenEndpoint: string;
  expectedRoomName: string | null;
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

type TwilioRoom = {
  name: string;
  localParticipant: {
    tracks: Map<string, TrackPublication>;
    audioTracks: Map<string, TrackPublication>;
    videoTracks: Map<string, TrackPublication>;
  };
  participants: Map<string, TwilioParticipant>;
  on: (event: string, listener: (participant: TwilioParticipant) => void) => void;
  disconnect: () => void;
};

function clearElement(element: HTMLElement | null): void {
  if (!element) {
    return;
  }

  while (element.firstChild) {
    element.firstChild.remove();
  }
}

function attachTrack(track: AttachableTrack, container: HTMLElement | null): void {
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
}: TwilioVideoRoomProps) {
  const localMediaRef = useRef<HTMLDivElement | null>(null);
  const remoteMediaRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<TwilioRoom | null>(null);
  const [roomState, setRoomState] = useState<RoomState>("idle");
  const [statusMessage, setStatusMessage] = useState(
    "Camera and microphone access starts only when you join."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [remoteParticipantCount, setRemoteParticipantCount] = useState(0);

  useEffect(() => {
    return () => {
      stopLocalTracks(roomRef.current);
      roomRef.current?.disconnect();
      roomRef.current = null;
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

  async function joinRoom(): Promise<void> {
    if (roomState === "connecting" || roomState === "connected") {
      return;
    }

    setRoomState("checking");
    setErrorMessage(null);
    setStatusMessage("Checking browser video support.");

    try {
      const Video = (await import("twilio-video")) as {
        connect: (
          token: string,
          options: {
            name: string;
            audio: boolean;
            video: { width: number };
          }
        ) => Promise<TwilioRoom>;
        isSupported: boolean;
      };

      if (!Video.isSupported) {
        throw new Error("This browser does not support Twilio Video.");
      }

      setRoomState("connecting");
      setStatusMessage("Preparing your secure video room.");

      const tokenResponse = await clientAuthedFetchJson<AppointmentVideoTokenResult>(
        tokenEndpoint,
        {
          method: "POST",
          defaultErrorMessage: "Could not prepare your video access.",
        }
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

      setRoomState("connected");
      setStatusMessage(`Connected to ${room.name}.`);
    } catch (error) {
      setRoomState("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while joining the video consultation."
      );
      setStatusMessage("Video consultation could not be started.");
      stopLocalTracks(roomRef.current);
      roomRef.current?.disconnect();
      roomRef.current = null;
    }
  }

  function leaveRoom(): void {
    stopLocalTracks(roomRef.current);
    roomRef.current?.disconnect();
    roomRef.current = null;
    clearElement(remoteMediaRef.current);
    clearElement(localMediaRef.current);
    setRemoteParticipantCount(0);
    setRoomState("ended");
    setStatusMessage("You left the video consultation.");
  }

  function toggleAudio(): void {
    const nextEnabled = !audioEnabled;

    for (const publication of roomRef.current?.localParticipant.audioTracks.values() ?? []) {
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

    for (const publication of roomRef.current?.localParticipant.videoTracks.values() ?? []) {
      if (nextEnabled) {
        publication.track?.enable?.();
      } else {
        publication.track?.disable?.();
      }
    }

    setVideoEnabled(nextEnabled);
  }

  const connected = roomState === "connected";
  const busy = roomState === "checking" || roomState === "connecting";

  return (
    <section className={styles.roomPanel} aria-label="Video consultation room">
      <div className={styles.stage}>
        <div className={styles.remoteMedia} ref={remoteMediaRef}>
          {!connected || remoteParticipantCount === 0 ? (
            <div className={styles.waitingState}>
              <h2>
                {connected ? "Waiting for the other participant" : "Ready when you are"}
              </h2>
              <p>{statusMessage}</p>
            </div>
          ) : null}
        </div>
        <div
          className={`${styles.localMedia} ${
            connected ? "" : styles.localMediaHidden
          }`.trim()}
          ref={localMediaRef}
          aria-label="Your camera preview"
        />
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
              {busy ? "Connecting..." : roomState === "ended" ? "Rejoin" : "Join call"}
            </button>
          ) : (
            <>
              <button className={styles.controlButton} type="button" onClick={toggleAudio}>
                {audioEnabled ? "Mute" : "Unmute"}
              </button>
              <button className={styles.controlButton} type="button" onClick={toggleVideo}>
                {videoEnabled ? "Stop camera" : "Start camera"}
              </button>
              <button className={styles.dangerButton} type="button" onClick={leaveRoom}>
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
        {errorMessage ? <p className={styles.errorText}>{errorMessage}</p> : null}
      </aside>
    </section>
  );
}
