// Is this a page of the built site? Asked of the static files themselves, so there's no list to keep up to date.
export async function isPage(assets: Fetcher, requestUrl: string, path: string): Promise<boolean> {
  if (path.startsWith("/_")) return false;
  const response = await assets.fetch(new URL(path, requestUrl).toString(), { method: "HEAD", redirect: "manual" });
  // A redirect is the host adding the trailing slash to a real page.
  return response.status < 400;
}
