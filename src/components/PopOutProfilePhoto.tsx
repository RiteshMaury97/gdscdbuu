"use client";

import { useEffect, useId, useState } from "react";
import type { CSSProperties } from "react";
import styles from "./PopOutProfilePhoto.module.css";

type Props = {
  imageSrc?: string;
  name: string;
  size?: number;
  ringColor?: string;
  photoScale?: number;
  photoOffsetY?: number;
};

type PhotoState = "loading" | "ready" | "error";
const viewWidth = 500;
const centerX = 250;
const centerY = 320;
const outerRadius = 220;
const innerRadius = 200;
const innerDiameter = innerRadius * 2;
const personHeadRise = outerRadius * 2 * 0.2;
const personTop = centerY - outerRadius - personHeadRise;
const personHeight = centerY + innerRadius - personTop;

function profileNamePath(size: number) {
  // Keep the text baseline 12 CSS pixels beyond the ring at every size.
  const radius = outerRadius + (12 * viewWidth) / size;
  const startAngle = 170;
  const endAngle = 245;
  const point = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return {
      x: centerX + radius * Math.cos(radians),
      y: centerY + radius * Math.sin(radians),
    };
  };
  const start = point(startAngle);
  const end = point(endAngle);
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

export default function PopOutProfilePhoto({
  imageSrc,
  name,
  size = 320,
  ringColor = "#1A73E8",
  photoScale = 120,
  photoOffsetY = 0,
}: Props) {
  const generatedId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const personClipId = `pop-out-person-${generatedId}`;
  const namePathId = `pop-out-name-${generatedId}`;
  const [state, setState] = useState<PhotoState>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const responsiveSize = Math.max(200, Math.min(500, size));
  const labelFontSize = Math.max(35, (16 * viewWidth) / responsiveSize);
  const safePhotoScale = Math.max(100, Math.min(170, photoScale));
  const safePhotoOffsetY = Math.max(-80, Math.min(80, photoOffsetY));

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    setErrorMessage("");
    if (!imageSrc) {
      setState("ready");
      return () => {
        cancelled = true;
      };
    }
    const photo = new Image();
    photo.onload = () => {
      if (cancelled) return;
      setState("ready");
    };
    photo.onerror = () => {
      if (cancelled) return;
      setErrorMessage("Could not load this profile photo.");
      setState("error");
    };
    photo.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc, retryCount]);

  const sizeStyle = {
    "--profile-photo-size": `${responsiveSize}px`,
    "--name-font-size": `${labelFontSize}px`,
    "--profile-photo-scale": `${safePhotoScale / 100}`,
    "--profile-photo-offset-y": `${safePhotoOffsetY}px`,
  } as CSSProperties;

  return (
    <div className={styles.wrapper} style={sizeStyle}>
      <svg
        className={styles.artwork}
        viewBox="0 0 500 560"
        role="img"
        aria-label={`${name}'s pop-out profile photo`}
      >
        <defs>
          <clipPath id={personClipId} clipPathUnits="userSpaceOnUse">
            <rect
              x={centerX - innerRadius}
              y="0"
              width={innerDiameter}
              height={centerY}
            />
            <circle cx={centerX} cy={centerY} r={innerRadius} />
          </clipPath>
          <path id={namePathId} d={profileNamePath(responsiveSize)} />
        </defs>

        <circle
          cx={centerX}
          cy={centerY}
          r="210"
          fill="none"
          stroke={ringColor}
          strokeWidth="20"
        />

        {imageSrc && state === "ready" && (
          <image
            className={styles.person}
            href={imageSrc}
            x={centerX - innerRadius}
            y={personTop}
            width={innerDiameter}
            height={personHeight}
            preserveAspectRatio="xMidYMin slice"
            clipPath={`url(#${personClipId})`}
          />
        )}

        <text className={styles.name} aria-hidden="true">
          <textPath href={`#${namePathId}`} startOffset="0%">
            {name}
          </textPath>
        </text>

      </svg>
      {state === "error" && (
        <div className={styles.error} role="alert">
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className={styles.retry}
          >
            Retry loading photo
          </button>
        </div>
      )}
    </div>
  );
}
