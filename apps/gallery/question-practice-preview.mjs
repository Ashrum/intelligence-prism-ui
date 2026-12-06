import { createHash } from "node:crypto";
import { practicePreviewResponses } from "./src/question-related-examples.ts";

// Serve the same small, local JSON responses in development and the static Gallery.
export function questionPracticePreview() {
  const moduleId = "virtual:question-practice-previews";
  const assets = practicePreviewResponses().map(({ key, items }) => {
    const bytes = JSON.stringify(items);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    return { key, bytes, fileName: `assets/question-practice-${hash}.json` };
  });
  const byPath = new Map(assets.map(({ fileName, bytes }) => [`/${fileName}`, bytes]));
  const urls = Object.fromEntries(assets.map(({ key, fileName }) => [key, `/${fileName}`]));
  return {
    name: "ole-question-practice-preview",
    resolveId(id) { if (id === moduleId) return "\0" + id; },
    load(id) { if (id === "\0" + moduleId) return `export default ${JSON.stringify(urls)}`; },
    generateBundle() {
      for (const [path, source] of byPath) this.emitFile({ type: "asset", fileName: path.slice(1), source });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const body = byPath.get(request.url?.split("?")[0]);
        if (body === undefined) return next();
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(body);
      });
    },
  };
}
