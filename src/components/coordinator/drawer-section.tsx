import type { ReactNode } from "react";

export function DrawerSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-[12px] font-medium uppercase tracking-wide text-[#676e78]">
          {title}
        </h3>
        {hint ? (
          <span className="text-[12px] text-[#858c96]">{hint}</span>
        ) : null}
      </div>
      {children}
    </section>
  );
}
