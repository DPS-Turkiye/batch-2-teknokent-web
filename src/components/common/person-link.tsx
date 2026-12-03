import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { programPersonHref } from "@/lib/program-links";

/** A person's row: a link to their profile page when the viewer may open it, plain otherwise. */
export function PersonLink({
  userId,
  name,
  linked,
  className,
  children,
}: {
  userId: string;
  /** Names the link "<name> profilini aç", picture and all. */
  name: string;
  linked: boolean;
  className: string;
  children: ReactNode;
}) {
  const t = useTranslations("profilePicture");
  if (!linked) return <div className={className}>{children}</div>;
  return (
    <Link
      href={programPersonHref({ userId })}
      aria-label={t("open", { name })}
      className={`${className} hover:bg-[#f7f8f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#26a4ff]`}
    >
      {children}
    </Link>
  );
}
