import type { MentorAvailabilityWeek } from "@/interfaces/mentor";

/** The mentor's profile page, which holds the availability editor. */
export const MENTOR_PROFILE_PATH = "/mentor-profile";
/** `?availability=edit` opens the editor straight away; the weekly e-mail links here. */
export const MENTOR_AVAILABILITY_EDIT_PARAM = "availability";
export const MENTOR_AVAILABILITY_EDIT_VALUE = "edit";

export function opensAvailabilityEditor(value: string | null) {
  return value === MENTOR_AVAILABILITY_EDIT_VALUE;
}

/**
 * The weekly prompt shows on every mentor page, except while the e-mail's link has the availability editor open on
 * the profile page: that editor offers the same confirm, and the two dialogs must not stack. A mentor who had to sign
 * in first lands on the profile page without the link, and is asked there.
 */
export function showsWeekPrompt(
  week: MentorAvailabilityWeek | undefined,
  pathname: string,
  editorLinked: boolean,
) {
  return (
    week?.promptDue === true &&
    !(editorLinked && pathname === MENTOR_PROFILE_PATH)
  );
}

/** "My times are still right" is offered until the mentor changes or confirms their times this week. */
export function canConfirmWeek(week: MentorAvailabilityWeek | undefined) {
  return week?.confirmedAt === null;
}
