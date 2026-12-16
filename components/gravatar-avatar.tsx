"use client";

import { useEffect, useState } from "react";

type GravatarAvatarProps = {
  email?: string | null;
  name?: string | null;
  size?: number;
  className: string;
};

/**
 * Displays the Gravatar associated with an email address.
 * Only a SHA-256 email hash is sent to Gravatar; the raw email stays local.
 */
export function GravatarAvatar({ email, name, size = 96, className }: GravatarAvatarProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAvatarUrl(null);
    setFailed(false);

    const normalizedEmail = (email || "").trim().toLowerCase();
    if (!normalizedEmail || !globalThis.crypto?.subtle) return;

    const digest = async () => {
      try {
        const bytes = new TextEncoder().encode(normalizedEmail);
        const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
        const hash = Array.from(new Uint8Array(hashBuffer))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        const safeSize = Math.min(512, Math.max(32, Math.round(size)));
        if (!cancelled) {
          setAvatarUrl(`https://0.gravatar.com/avatar/${hash}?s=${safeSize}&d=identicon&r=g`);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void digest();
    return () => { cancelled = true; };
  }, [email, size]);

  const fallback = (name || email || "F").trim().charAt(0).toUpperCase() || "F";
  const showImage = Boolean(avatarUrl) && !failed;

  return (
    <span className={className} role="img" aria-label={`تصویر پروفایل ${name || "کاربر"}`}>
      {showImage ? (
        <img
          src={avatarUrl || ""}
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{fallback}</span>
      )}
    </span>
  );
}
