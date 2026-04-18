"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import styles from "@/src/features/patient/components/PatientPortalPage.module.css";

type PatientConsultationActionMenuProps = {
  appointmentHref: string;
  doctorProfileHref: string;
  doctorName: string;
};

type ActionMenuPosition = {
  top: number;
  left: number;
};

const ACTION_MENU_WIDTH = 236;
const ACTION_MENU_ESTIMATED_HEIGHT = 132;
const ACTION_MENU_GAP = 8;
const ACTION_MENU_VIEWPORT_PADDING = 16;

export default function PatientConsultationActionMenu({
  appointmentHref,
  doctorProfileHref,
  doctorName,
}: PatientConsultationActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<ActionMenuPosition | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;

    if (!trigger) {
      setPosition(null);
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth = popupRef.current?.offsetWidth ?? ACTION_MENU_WIDTH;
    const menuHeight =
      popupRef.current?.offsetHeight ?? ACTION_MENU_ESTIMATED_HEIGHT;
    const maxLeft =
      window.innerWidth - menuWidth - ACTION_MENU_VIEWPORT_PADDING;
    const maxTop =
      window.innerHeight - menuHeight - ACTION_MENU_VIEWPORT_PADDING;
    const belowTop = triggerRect.bottom + ACTION_MENU_GAP;
    const aboveTop = triggerRect.top - menuHeight - ACTION_MENU_GAP;
    const shouldOpenAbove =
      belowTop + menuHeight >
        window.innerHeight - ACTION_MENU_VIEWPORT_PADDING &&
      aboveTop >= ACTION_MENU_VIEWPORT_PADDING;
    const nextPosition = {
      top: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(shouldOpenAbove ? aboveTop : belowTop, maxTop),
      ),
      left: Math.max(
        ACTION_MENU_VIEWPORT_PADDING,
        Math.min(triggerRect.right - menuWidth, maxLeft),
      ),
    };

    setPosition((current) => {
      if (
        current &&
        current.top === nextPosition.top &&
        current.left === nextPosition.left
      ) {
        return current;
      }

      return nextPosition;
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;

      if (
        !triggerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    updatePosition();
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <div
      ref={triggerRef}
      className={styles.patientActionMenuWrap}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={styles.patientActionButton}
        aria-label={`Open actions for consultation with ${doctorName}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <svg viewBox="0 0 20 20" focusable="false" aria-hidden="true">
          <circle cx="5" cy="10" r="1.25" fill="currentColor" />
          <circle cx="10" cy="10" r="1.25" fill="currentColor" />
          <circle cx="15" cy="10" r="1.25" fill="currentColor" />
        </svg>
      </button>

      {open
        ? createPortal(
            <div
              ref={popupRef}
              className={styles.patientActionMenu}
              role="menu"
              aria-label="Consultation actions"
              style={{
                top: position?.top ?? 0,
                left: position?.left ?? 0,
                visibility: position ? "visible" : "hidden",
              }}
            >
              <p className={styles.patientActionMenuTitle}>Actions</p>
              <Link
                href={appointmentHref}
                className={styles.patientActionMenuItem}
                role="menuitem"
                onClick={() => setOpen(false)}
              >
                Appointment details
              </Link>
              <Link
                href={doctorProfileHref}
                className={styles.patientActionMenuItem}
                role="menuitem"
                onClick={() => setOpen(false)}
              >
                View doctor profile
              </Link>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
