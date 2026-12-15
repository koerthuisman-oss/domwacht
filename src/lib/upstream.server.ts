// upstreams get a plain name, not a person or a contact address
const userAgent = "domwacht";

/**
 * fetches `url`, and throws when it fails or answers with an error status, or takes longer
 * than `timeout` ms
 */
export async function fetchOk(url: string, timeout = 8000) {
  const response = await fetch(url, {
    headers: { "user-agent": userAgent },
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  return response;
}
