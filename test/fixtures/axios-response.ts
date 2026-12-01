import { AxiosHeaders, type AxiosResponse } from "axios";

/** What axios resolves with for a response carrying `data`; the request config is an empty one. */
export function createAxiosResponse<T>(
  data: T,
  status: number,
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? "OK" : "Error",
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
}
