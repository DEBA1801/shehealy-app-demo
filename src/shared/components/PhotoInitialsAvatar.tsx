"use client";

import { useEffect, useState } from "react";

type PhotoInitialsAvatarProps = {
  src: string | null | undefined;
  initials: string;
  className: string;
  imageClassName: string;
};

export default function PhotoInitialsAvatar({
  src,
  initials,
  className,
  imageClassName,
}: PhotoInitialsAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(src) && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  return (
    <span className={className} aria-hidden="true">
      {showImage ? (
        <img
          className={imageClassName}
          src={src ?? undefined}
          alt=""
          onError={() => setImageFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}
