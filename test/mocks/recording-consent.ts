/**
 * A stand-in for `@/hooks/use-recording-consent` with nothing to ask, for screens tested without a session or a query
 * client: `vi.mock("@/hooks/use-recording-consent", () => import("@test/mocks/recording-consent"))`.
 */
export const RECORDING_CONSENT_QUERY_KEY = ["recording-consent"] as const;

export const useConsentBeforeJoin = () => () => false;

export const useMeetingRecordingConsent = () => ({
  consent: null,
  change: () => undefined,
});

export const useGivenRecordingConsents = () => ({
  meetings: [],
  isLoading: false,
  isError: false,
});
