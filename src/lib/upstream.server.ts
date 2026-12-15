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

/**
 * fetches `url` unless it is still the version with `etag`, then `null`. a 304 costs the
 * upstream almost nothing, so polling it more often than it changes stays within its limits
 */
export async function fetchChanged(url: string, etag: string | undefined) {
  const response = await fetch(url, {
    headers: { "user-agent": userAgent, ...(etag && { "if-none-match": etag }) },
    signal: AbortSignal.timeout(8000),
  });

  if (etag && response.status === 304) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  return response;
}
