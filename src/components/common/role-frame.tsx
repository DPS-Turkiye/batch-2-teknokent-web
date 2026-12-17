"use client";

import {
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

import { AdminIcon } from "@/components/admin/admin-ui";
import { MentonWordmark } from "@/components/common/menton-wordmark";
import { NotificationMenu } from "@/components/common/notification-menu";
import { FeedbackButton } from "@/components/dashboard/feedback-button";
import { AccountSettingsDialog } from "@/components/hoc/account-dialogs";
import { WorkspaceSwitcher } from "@/components/hoc/workspace-switcher";
import { ProductTour } from "@/components/product-tour/product-tour";
import {
  useAppSession,
  useSession,
} from "@/components/providers/session-provider";
import { useEdition } from "@/hooks/use-edition";
import { useNavGroupMenu } from "@/hooks/use-nav-group-menu";
import { useRoleGate } from "@/hooks/use-role-gate";
import { UserRole } from "@/interfaces/session";
import { Workspace } from "@/interfaces/workspace";
import { openNavEntries } from "@/lib/edition-nav";
import { isNavGroup, isNavGroupActive } from "@/lib/role-nav";
import { initials } from "@/lib/utils";
import type messages from "@/messages/tr.json";
import { FeedbackTone } from "@/types/feedback-tone";
import { IaAccent } from "@/types/ia-theme";
import type { RoleNavEntry, RoleNavGroup, RoleNavItem } from "@/types/role-nav";

export type { RoleNavEntry, RoleNavGroup, RoleNavItem };

/** ODTÜ red for the ODTÜ workspaces (Figma "Nav / Öğrenci" and "Nav / Akademisyen"); the neutral theme otherwise. */
const WORKSPACE_ACCENT: Record<Workspace, IaAccent | null> = {
  [Workspace.Admin]: null,
  [Workspace.Coordinator]: null,
  [Workspace.OdtuAcademician]: IaAccent.Odtu,
  [Workspace.OdtuStudent]: IaAccent.Odtu,
  [Workspace.GirisimMentor]: null,
  [Workspace.GirisimMentee]: null,
};

export type RoleMenuLabel = Extract<
  keyof (typeof messages)["roleFrame"],
  `${string}Menu`
>;

/**
 * The white menton frame shared by the staff and ODTÜ workspaces: logo, pill menu,
 * notifications and account menu. Staff frames pass the permissions they need, ODTÜ frames their
 * `workspace`; anyone else is sent to their own home. `roleLabel` names the workspace under the
 * user's name in place of the account's role.
 */
export function RoleFrame({
  allowedRoles = [],
  workspace,
  homeHref,
  menuLabel,
  nav,
  roleLabel,
  children,
}: {
  allowedRoles?: UserRole[];
  workspace?: Workspace;
  homeHref: string;
  menuLabel: RoleMenuLabel;
  nav: RoleNavEntry[];
  roleLabel?: string | undefined;
  children: ReactNode;
}) {
  const t = useTranslations("common");
  const { allowed, isLoading } = useRoleGate(allowedRoles, workspace);

  if (isLoading || !allowed) {
    return (
      <div className="grid min-h-screen place-items-center bg-white text-sm text-[#858c96]">
        {t("loading")}
      </div>
    );
  }

  return (
    <RoleShell
      accent={
        workspace ? (WORKSPACE_ACCENT[workspace] ?? undefined) : undefined
      }
      homeHref={homeHref}
      menuLabel={menuLabel}
      nav={nav}
      roleLabel={roleLabel}
    >
      {children}
      {workspace ? <ProductTour workspace={workspace} /> : null}
    </RoleShell>
  );
}

function RoleShell({
  accent,
  homeHref,
  menuLabel,
  nav,
  roleLabel: workspaceLabel,
  children,
}: {
  /** The design-system theme: ODTÜ red for the ODTÜ workspaces, the neutral ink theme otherwise. */
  accent?: IaAccent | undefined;
  homeHref: string;
  menuLabel: RoleMenuLabel;
  nav: RoleNavEntry[];
  roleLabel?: string | undefined;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const session = useAppSession();
  const shownNav = openNavEntries(useEdition(), nav);
  const { logout } = useSession();
  const t = useTranslations("appShell");
  const tFrame = useTranslations("roleFrame");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const tAccount = useTranslations("accountMenu");
  const roleLabel =
    workspaceLabel ?? t(`roles.${session?.role ?? UserRole.Mentee}`);
  const name = session?.fullName ?? roleLabel;
  const mark = initials(name) || "AD";

  async function handleLogout() {
    await logout();
    window.location.replace("/login");
  }

  return (
    <div
      data-ia-accent={accent}
      className="min-h-screen bg-white text-[#22262b]"
    >
      <header className="sticky top-0 z-40 border-b border-transparent bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-[106px] sm:px-8 lg:px-12">
          <MentonWordmark href={homeHref} />
          <nav
            aria-label={tFrame(menuLabel)}
            className="hidden items-center gap-0.5 rounded-full border border-border-subtle bg-background-surface p-1.5 shadow-hover lg:flex"
          >
            {shownNav.map((entry) =>
              isNavGroup(entry) ? (
                <NavGroupMenu
                  key={`group-${entry.label}`}
                  group={entry}
                  pathname={pathname}
                />
              ) : (
                <NavLink
                  key={entry.href}
                  item={entry}
                  active={entry.match(pathname)}
                />
              ),
            )}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationMenu appearance="admin" />
            <span className="hidden h-6 w-px bg-[#dde1e6] sm:block" />
            <div className="relative">
              <button
                type="button"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((open) => !open)}
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 sm:pr-2"
              >
                <span className="grid size-8 place-items-center rounded-full bg-background-selected type-label-sm text-text-accent">
                  {mark}
                </span>
                {/* Between lg and xl the name gives its room to the nav, which shares the row. */}
                <span className="hidden text-left leading-tight sm:block lg:hidden xl:block">
                  <span className="block text-[12.5px] font-medium">
                    {name}
                  </span>
                  <span className="block text-[11px] text-[#858c96]">
                    {roleLabel}
                  </span>
                </span>
                <AdminIcon
                  src="/admin/nav-chevron.svg"
                  width={16}
                  height={16}
                  className="hidden sm:block"
                />
              </button>
              {accountOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-[#e9ecef] bg-white py-1 shadow-lg"
                >
                  <WorkspaceSwitcher
                    itemClassName={MENU_ITEM_CLASS}
                    onSwitched={() => setAccountOpen(false)}
                  />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      setSettingsOpen(true);
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <Settings aria-hidden className="size-4" />
                    {tAccount("settings")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleLogout()}
                    className={MENU_ITEM_CLASS}
                  >
                    <LogOut className="size-4" />
                    {t("logout")}
                  </button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-full border border-[#e9ecef] lg:hidden"
              aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav
            aria-label={tFrame(menuLabel)}
            className="space-y-1 border-t border-[#f0f2f4] px-4 py-3 lg:hidden"
          >
            {shownNav.map((entry) =>
              isNavGroup(entry) ? (
                <MobileNavGroup
                  key={`group-${entry.label}`}
                  group={entry}
                  pathname={pathname}
                  onNavigate={() => setMenuOpen(false)}
                />
              ) : (
                <MenuRow
                  key={entry.href}
                  item={entry}
                  active={entry.match(pathname)}
                  onNavigate={() => setMenuOpen(false)}
                />
              ),
            )}
          </nav>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-6 sm:px-8 sm:pt-7 lg:px-12">
        {children}
      </main>
      {pathname === homeHref ? (
        <FeedbackButton tone={FeedbackTone.Workspace} />
      ) : null}
      {settingsOpen ? (
        <AccountSettingsDialog onClose={() => setSettingsOpen(false)} />
      ) : null}
    </div>
  );
}

function pillClassName(active: boolean) {
  return `flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-[11px] type-label xl:px-4 ${
    active
      ? "bg-action-accent text-text-inverse"
      : "text-text-muted hover:text-text-primary"
  }`;
}

const MENU_ITEM_CLASS =
  "flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] text-[#22262b] hover:bg-[#f8f9fa] disabled:opacity-60";

function NavLink({ item, active }: { item: RoleNavItem; active: boolean }) {
  const t = useTranslations("roleFrame");
  if (item.disabled) {
    return (
      <span
        aria-disabled="true"
        data-tour={`nav-${item.label}`}
        title={t("soon")}
        className="flex cursor-default items-center gap-2 whitespace-nowrap rounded-full px-3 py-[11px] text-[14px] leading-[1.3] text-[#cfd4da] xl:px-4"
      >
        <NavGlyph src={item.icon} className="hidden xl:block" />
        {t(`nav.${item.label}`)}
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-tour={`nav-${item.label}`}
      className={pillClassName(active)}
    >
      <NavGlyph src={item.icon} className="hidden xl:block" />
      {t(`nav.${item.label}`)}
      {item.soon ? (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10.5px] leading-none font-medium ${
            active ? "bg-white/15 text-white" : "bg-[#f4f5f7] text-[#858c96]"
          }`}
        >
          {t("soon")}
        </span>
      ) : null}
    </Link>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
function NavGroupMenu({
  group,
  pathname,
}: {
  group: RoleNavGroup;
  pathname: string;
}) {
  const t = useTranslations("roleFrame");
  const { rootRef, buttonRef, open, toggle, close } = useNavGroupMenu(pathname);
  const listId = useId();
  const active = isNavGroupActive(group, pathname);
  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-current={active ? "true" : undefined}
        data-tour={`nav-${group.label}`}
        onClick={toggle}
        className={pillClassName(active)}
      >
        <SlidersHorizontal
          aria-hidden
          className="hidden size-5 shrink-0 xl:block"
        />
        {t(`nav.${group.label}`)}
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? (
        <ul
          id={listId}
          className="absolute right-0 top-[calc(100%+12px)] z-50 w-56 space-y-1 rounded-2xl border border-[#e9ecef] bg-white p-1.5 shadow-lg"
        >
          {group.items.map((item) => (
            <li key={item.href}>
              <MenuRow
                item={item}
                active={item.match(pathname)}
                onNavigate={close}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Below lg the menu stays one flat list; a group's pages follow its name as a small heading. */
function MobileNavGroup({
  group,
  pathname,
  onNavigate,
}: {
  group: RoleNavGroup;
  pathname: string;
  onNavigate: () => void;
}) {
  const t = useTranslations("roleFrame");
  const headingId = useId();
  return (
    <div role="group" aria-labelledby={headingId} className="space-y-1">
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      <p
        id={headingId}
        className="px-3 pb-1 pt-3 type-label-sm text-text-muted"
      >
        {t(`nav.${group.label}`)}
      </p>
      {group.items.map((item) => (
        <MenuRow
          key={item.href}
          item={item}
          active={item.match(pathname)}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  );
}

/** A page in the mobile menu or in a group's list. */
function MenuRow({
  item,
  active,
  onNavigate,
}: {
  item: RoleNavItem;
  active: boolean;
  onNavigate: () => void;
}) {
  const t = useTranslations("roleFrame");
  if (item.disabled) {
    return (
      <span
        aria-disabled="true"
        className="flex items-center gap-2 rounded-2xl px-3 py-3 text-sm text-[#cfd4da]"
      >
        <NavGlyph src={item.icon} />
        {t(`nav.${item.label}`)}
        <SoonBadge />
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 rounded-2xl px-3 py-3 text-sm ${
        active ? "bg-action-accent text-text-inverse" : "text-text-muted"
      }`}
    >
      <NavGlyph src={item.icon} />
      {t(`nav.${item.label}`)}
      {item.soon ? <SoonBadge /> : null}
    </Link>
  );
}

function SoonBadge() {
  const t = useTranslations("roleFrame");
  return (
    <span className="ml-auto rounded-full bg-[#f4f5f7] px-2 py-0.5 text-[11px] text-[#858c96]">
      {t("soon")}
    </span>
  );
}

function NavGlyph({
  src,
  className = "",
}: {
  src: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`size-5 shrink-0 bg-current ${className}`}
      style={{
        mask: `url(${src}) center / 20px 20px no-repeat`,
        WebkitMask: `url(${src}) center / 20px 20px no-repeat`,
      }}
    />
  );
}
