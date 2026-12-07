import type { APIRoute } from "astro";
import { loadChangelog } from "../lib/changelog";
import { loadChecksum, renderInstallScript } from "../lib/install-script";

export const GET: APIRoute = async () => {
  const [latest] = await loadChangelog();
  const script = renderInstallScript(latest.version, await loadChecksum(latest.version));
  return new Response(script, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
