// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import type { TaskCompletion } from "@/interfaces/task-completion";

export function TaskCompletionMeter({ tasks }: { tasks: TaskCompletion }) {
  const t = useTranslations("taskCompletion");
  return (
    <div>
      {tasks.percent === null ? (
        <p className="text-[13px] text-[#858c96]">{t("empty")}</p>
      ) : (
        <>
          <p className="text-[13.5px] text-[#22262b]">
            {t("done", {
              completed: tasks.completed,
              total: tasks.total,
              percent: tasks.percent,
            })}
          </p>
          <div
            role="progressbar"
            aria-valuenow={tasks.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("title")}
            className="mt-3 h-2 overflow-hidden rounded-full bg-[#eef0f2]"
          >
            <div
              className="h-full rounded-full bg-[#2f9e6b]"
              style={{ width: `${tasks.percent}%` }}
            />
          </div>
        </>
      )}
      <p className="mt-2 text-[12px] text-[#858c96]">{t("scope")}</p>
    </div>
  );
}
