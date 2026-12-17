"use client";

import { useEffect, useState } from "react";
import { avatars } from "@/lib/appwrite";

type GravatarAvatarProps = {
  userId?: string;
  email?: string | null;
  name?: string | null;
  size?: number;
  className: string;
};

/**
 * Shows an Appwrite-resolved profile photo (including Google OAuth identity photos).
 * Falls back to a privacy-preserving Gravatar URL or the user's initials.
 */
export function GravatarAvatar({ userId, email, name, size = 96, className }: GravatarAvatarProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAvatarUrl(null);
    setFailed(false);

    const safeSize = Math.min(512, Math.max(32, Math.round(size)));

    if (userId) {
      try {
        const resolved = avatars.getPhoto({
          userId,
          width: safeSize,
          height: safeSize,
        });
        if (!cancelled) setAvatarUrl(String(resolved));
        return () => { cancelled = true; };
      } catch {
        if (!cancelled) setFailed(true);
        return () => { cancelled = true; };
      }
    }

    const normalizedEmail = (email || "").trim().toLowerCase();
    if (!normalizedEmail || !globalThis.crypto?.subtle) return;

    const digest = async () => {
      try {
        const bytes = new TextEncoder().encode(normalizedEmail);
        const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
        const hash = Array.from(new Uint8Array(hashBuffer))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        if (!cancelled) {
          setAvatarUrl("https://0.gravatar.com/avatar/" + hash + "?s=" + safeSize + "&d=identicon&r=g");
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    void digest();
    return () => { cancelled = true; };
  }, [email, name, size, userId]);

  const fallback = (name || email || "F").trim().charAt(0).toUpperCase() || "F";
  const showImage = Boolean(avatarUrl) && !failed;

  return (
    <span className={className} role="img" aria-label={"تصویر پروفایل " + (name || "کاربر")}>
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
