import { X509Certificate } from "node:crypto";
import { connect, type DetailedPeerCertificate, rootCertificates } from "node:tls";

/** Follow at most this many "CA Issuers" links (leaf → intermediate → … → root). */
const MAX_DEPTH = 4;
const TIMEOUT_MS = 15_000;

const roots = rootCertificates.map((pem) => new X509Certificate(pem));
const isSelfSigned = (cert: X509Certificate) => cert.subject === cert.issuer;
const issuedByTrustedRoot = (cert: X509Certificate) =>
  roots.some((root) => cert.checkIssued(root) && cert.verify(root.publicKey));

/** The certificates the server sends, leaf first. Read without verifying: they are only used to build the chain. */
function sentCertificates(url: URL, legacy: number): Promise<X509Certificate[]> {
  return new Promise((resolve, reject) => {
    const socket = connect({
      host: url.hostname,
      port: Number(url.port) || 443,
      servername: url.hostname,
      rejectUnauthorized: false,
      secureOptions: legacy,
      timeout: TIMEOUT_MS,
    });
    socket.once("secureConnect", () => {
      const chain: X509Certificate[] = [];
      let cert: DetailedPeerCertificate | undefined = socket.getPeerCertificate(true);
      while (cert?.raw && !chain.some((c) => c.raw.equals(cert?.raw as Buffer))) {
        chain.push(new X509Certificate(cert.raw));
        cert = cert.issuerCertificate;
      }
      socket.end();
      resolve(chain);
    });
    socket.once("timeout", () => socket.destroy(new Error("TLS handshake timed out")));
    socket.once("error", reject);
  });
}

/** The "CA Issuers" URL in a certificate: where its issuer's certificate can be downloaded. */
function caIssuersUrl(cert: X509Certificate): string | undefined {
  return cert.infoAccess?.match(/CA Issuers - URI:(\S+)/)?.[1];
}

async function download(url: string): Promise<X509Certificate | undefined> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) return undefined;
  try {
    return new X509Certificate(Buffer.from(await res.arrayBuffer())); // DER or PEM
  } catch {
    return undefined; // e.g. a PKCS#7 bundle
  }
}

/**
 * The intermediate certificates a server forgot to send, fetched the way browsers do (AIA).
 * Only intermediates are returned, never a root: the connection must still end at a root
 * Node already trusts, so nothing becomes trusted that was not before.
 */
export async function missingIntermediates(url: URL, legacy: number): Promise<string[]> {
  const chain = await sentCertificates(url, legacy);
  let top = chain.at(-1);
  const found: X509Certificate[] = [];
  for (let depth = 0; top && depth < MAX_DEPTH; depth++) {
    if (isSelfSigned(top) || issuedByTrustedRoot(top)) break;
    const link = caIssuersUrl(top);
    const issuer = link ? await download(link) : undefined;
    if (!issuer || !top.checkIssued(issuer) || !top.verify(issuer.publicKey)) break;
    if (!isSelfSigned(issuer)) found.push(issuer);
    top = issuer;
  }
  return [...chain.slice(1), ...found].filter((c) => !isSelfSigned(c)).map((c) => c.toString());
}
