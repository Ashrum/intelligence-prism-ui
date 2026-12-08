import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

export async function startPrivateAgentFixtures() {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dependencies = join(root, "node_modules");
  await mkdir(dependencies, { recursive: true });
  const cacheDir = await mkdtemp(join(dependencies, ".vite-private-agent-"));
  let vite;
  let server;
  async function close() {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await vite?.close();
    const cache = await realpath(cacheDir);
    if (dirname(cache) === await realpath(dependencies)) await rm(cache, { recursive: true, force: true });
  }
  try {
    vite = await createServer({ root, cacheDir, server: { middlewareMode: true, hmr: false, watch: null },
      resolve: { dedupe: ["react", "react-dom"] },
      optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "@ole/ui", "@ole/ui/ai"] } });
    server = createHttpServer(vite.middlewares);
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    return { base, close, url: (scene, embedded = false) =>
      new URL(`/test/fixtures/agent-composer.html?scenario=${scene}${embedded ? "&embedded=1" : ""}`, base).href };
  } catch (error) {
    await close();
    throw error;
  }
}
