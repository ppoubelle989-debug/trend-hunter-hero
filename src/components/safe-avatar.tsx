import { useState } from "react";

/**
 * Avatar avec secours : si la photo (lien TikTok souvent expiré) ne charge
 * pas, on affiche un rond gris neutre au lieu d'une image cassée.
 */
export function SafeAvatar({
  src,
  alt,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`${className} bg-secondary/60`} aria-hidden="true" />;
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
