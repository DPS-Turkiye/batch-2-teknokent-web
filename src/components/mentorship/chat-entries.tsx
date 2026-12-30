// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { useChatTexts } from "@/hooks/use-chat-texts";
import type {
  ChatEntry,
  ChatEntryKind,
  ChatQuestion,
} from "@/lib/mentorship-messages";

/** What happened to a request, as a small line between the messages. */
export function ChatEventLine({
  entry,
}: {
  entry: Extract<ChatEntry, { kind: ChatEntryKind.Event }>;
}) {
  const texts = useChatTexts();
  return (
    <p className="text-center text-[11px] text-[#676e78]">
      {texts.event(entry)}
    </p>
  );
}

/** Above a mentor's question: the request it is about, and for the mentee the way to answer it. */
export function ChatQuestionHeader({
  question,
  onAnswer,
}: {
  question: ChatQuestion;
  onAnswer: ((requestId: string) => void) | null;
}) {
  const t = useTranslations("generalChat");
  const texts = useChatTexts();
  const label = texts.question(question.topic);
  return (
    <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-[#676e78]">
      <span className="font-medium">{label}</span>
      {onAnswer && question.isOpen ? (
        <button
          type="button"
          onClick={() => onAnswer(question.requestId)}
          aria-label={`${t("answer")}: ${label}`}
          className="rounded-full border border-[#e86f22] px-2.5 py-1 font-semibold text-[#e86f22] hover:bg-[#fdebdd]"
        >
          {t("answer")}
        </button>
      ) : null}
    </div>
  );
}

/** Above the message box while the next message answers a question. */
export function AnsweringNote({
  question,
  onCancel,
  className = "",
}: {
  question: ChatQuestion;
  onCancel: () => void;
  className?: string;
}) {
  const t = useTranslations("generalChat");
  const texts = useChatTexts();
  return (
    <p
      role="status"
      className={`flex items-center justify-between gap-3 text-[12px] text-[#9e4400] ${className}`}
    >
      {texts.answering(question.topic)}
      <button
        type="button"
        onClick={onCancel}
        className="shrink-0 font-semibold underline"
      >
        {t("cancelAnswer")}
      </button>
    </p>
  );
}
