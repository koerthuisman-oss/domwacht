// upstreams get a plain name, not a person or a contact address
const userAgent = "domwacht";

/** fetches `url`, and throws when it fails or answers with an error status */
export async function fetchOk(url: string) {
  const response = await fetch(url, {
    headers: { "user-agent": userAgent },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response;
}
