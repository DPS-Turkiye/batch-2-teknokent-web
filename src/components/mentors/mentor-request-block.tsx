// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId } from "react";

import { Badge } from "@/components/common/badge";
import { ModalDialog } from "@/components/common/modal-dialog";
import { SecondaryButton } from "@/components/common/secondary-button";
import type { MentorRequestBlock } from "@/interfaces/mentor";
import { MentorshipWorkspaceTab } from "@/types/mentorship";

/** Beside a mentor's name in a list; nothing for a mentor who takes requests. */
export function MentorRequestBlockBadge({
  block,
}: {
  block: MentorRequestBlock | null | undefined;
}) {
  const t = useTranslations("mentorRequestBlock");
  return block ? <Badge tone="amber">{t(`badge.${block}`)}</Badge> : null;
}

/** Where the request would be: why this mentor can't be asked, and the way to the others. */
export function MentorRequestBlockNotice({
  block,
  name,
}: {
  block: MentorRequestBlock;
  name: string;
}) {
  const t = useTranslations("mentorRequestBlock");
  return (
    <div className="space-y-3">
      <p
        role="note"
        className="rounded-lg bg-[#fff4ec] px-3 py-2.5 text-xs leading-[18px] text-[#9e4400]"
      >
        {t(`body.${block}`, { name })}
      </p>
      <Link
        href={`/mentorships?tab=${MentorshipWorkspaceTab.MentorPool}`}
        className="inline-flex rounded-lg border border-[#e86f22] px-4 py-[11px] text-sm font-medium text-[#22262b] transition hover:bg-[#fff4ec]"
      >
        {t("otherMentors")}
      </Link>
    </div>
  );
}

/** In place of the request form when the mentor stopped taking requests while it was being filled in. */
export function MentorRequestRefused({
  block,
  name,
  onClose,
}: {
  block: MentorRequestBlock;
  name: string;
  onClose: () => void;
}) {
  const t = useTranslations("mentorRequestBlock");
  const titleId = useId();
  return (
    <ModalDialog labelledBy={titleId} onClose={onClose}>
      <h2 id={titleId} className="text-lg font-semibold text-[#22262b]">
        {t("title")}
      </h2>
      <MentorRequestBlockNotice block={block} name={name} />
      <SecondaryButton onClick={onClose}>{t("close")}</SecondaryButton>
    </ModalDialog>
  );
}
