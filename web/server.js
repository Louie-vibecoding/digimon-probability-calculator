import { createServer } from "node:http";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const webRoot = path.join(projectRoot, "web");
const port = Number.parseInt(process.env.PORT ?? "4173", 10);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function safeResolve(basePath, relativePath) {
  const resolved = path.resolve(basePath, relativePath);
  if (!resolved.startsWith(basePath)) {
    return null;
  }
  return resolved;
}

async function resolveRequestPath(urlPath) {
  if (urlPath === "/") {
    return path.join(webRoot, "index.html");
  }

  const cleanPath = urlPath.replace(/^\/+/, "");
  const webCandidate = safeResolve(webRoot, cleanPath);
  if (webCandidate) {
    try {
      await access(webCandidate);
      return webCandidate;
    } catch {
    }
  }

  const projectCandidate = safeResolve(projectRoot, cleanPath);
  if (projectCandidate) {
    return projectCandidate;
  }

  return null;
}

createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host}`);
    const filePath = await resolveRequestPath(requestUrl.pathname);
    if (!filePath) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    const file = await readFile(filePath);
    const ext = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[ext] ?? "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    response.end(file);
  } catch (error) {
    const status = error?.code === "ENOENT" ? 404 : 500;
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(status === 404 ? "Not Found" : "Internal Server Error");
  }
}).listen(port, () => {
  console.log(`Digimon calculator web preview running at http://localhost:${port}`);
});
