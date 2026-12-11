"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useRef } from "react";

import { PhotoAvatar } from "@/components/common/avatar";
import type { useProfilePhoto } from "@/hooks/use-profile-photo";
import { PROFILE_PHOTO_TYPES } from "@/lib/personal-profile";

const ACCENTS = {
  orange: {
    colors: "bg-[#fbe2d0] text-[#c95c18]",
    icon: "/profile/add-photo.svg",
  },
  blue: {
    colors: "bg-[#e6f1f8] text-[#26a4ff]",
    icon: "/profile/add-photo-mentor.svg",
  },
} as const;

/** The person's own photo with the button that replaces it, on their profile page. */
export function ProfilePhotoPicker({
  name,
  initials,
  photo,
  accent,
}: {
  name: string;
  initials: string;
  photo: ReturnType<typeof useProfilePhoto>;
  accent: keyof typeof ACCENTS;
}) {
  const t = useTranslations("personalProfile");
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative shrink-0">
      <PhotoAvatar
        initials={initials}
        photoUrl={photo.photoUrl}
        className="size-[88px] text-[26px]"
        colors={ACCENTS[accent].colors}
        label={t("photoLabel", { name })}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={photo.isUploading}
        aria-label={t("uploadPhoto")}
        className="absolute bottom-0.5 right-[-4px] grid size-6 place-items-center rounded-full disabled:opacity-60"
      >
        <Image
          src={ACCENTS[accent].icon}
          alt=""
          width={24}
          height={24}
          className="size-6"
        />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept={PROFILE_PHOTO_TYPES.join(",")}
        aria-label={t("photoFile")}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) photo.upload(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
