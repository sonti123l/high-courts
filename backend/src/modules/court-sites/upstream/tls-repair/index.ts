import { constants } from "node:crypto";
import { rootCertificates } from "node:tls";
import { Agent } from "undici";
import { missingIntermediates } from "./chain.js";

/**
 * Many court sites have TLS set up in ways browsers tolerate and Node does not:
 * - the server leaves out its intermediate certificate (browsers download it; so do we, see chain.ts);
 * - the server lacks secure renegotiation (RFC 5746), which OpenSSL 3 refuses unless asked.
 * Certificates are still fully verified against the normal trusted roots.
 */
const REPAIRABLE = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "UNABLE_TO_GET_ISSUER_CERT",
  "ERR_SSL_UNSAFE_LEGACY_RENEGOTIATION_DISABLED",
]);

const LEGACY_SERVER_CONNECT = constants.SSL_OP_LEGACY_SERVER_CONNECT;

/** Whether a failed fetch failed for one of the reasons above. */
export function isRepairableTlsError(error: unknown): boolean {
  const cause = (error as { cause?: { code?: string } } | undefined)?.cause;
  return REPAIRABLE.has(cause?.code ?? "");
}

const agents = new Map<string, Promise<Agent>>();

/** A connection pool for this site that copes with its TLS setup (built once per origin). */
export function repairedAgent(url: URL): Promise<Agent> {
  let agent = agents.get(url.origin);
  if (!agent) {
    agent = missingIntermediates(url, LEGACY_SERVER_CONNECT).then(
      (intermediates) =>
        new Agent({ connect: { ca: [...rootCertificates, ...intermediates], secureOptions: LEGACY_SERVER_CONNECT } }),
    );
    agent.catch(() => agents.delete(url.origin));
    agents.set(url.origin, agent);
  }
  return agent;
}
