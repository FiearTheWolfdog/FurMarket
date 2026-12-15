import { isIP } from "node:net";

// The client address is read only from the one header the deployment says its proxy controls.
// Any other source can be forged, so without a trusted header every client shares one bucket.
export function clientIp(headers: Headers, trustedHeader: string | undefined): string {
  if (!trustedHeader) return "unknown";

  const first = headers.get(trustedHeader)?.split(",")[0]?.trim() ?? "";
  const candidate = first
    .replace(/^\[(.+)\](?::\d+)?$/, "$1")
    .replace(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/, "$1");

  return isIP(candidate) ? candidate : "unknown";
}
