import { build } from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const serve = process.argv.includes("--serve");
const issuer = (process.env.KEYCLOAK_ISSUER || "").replace(/\/+$/, "");
const gateway = (process.env.FITNESS_GATEWAY_URL || "").replace(/\/+$/, "");
const clientId = process.env.KEYCLOAK_CLIENT_ID || "";

if (
  [issuer, gateway, clientId].some(Boolean) &&
  ![issuer, gateway, clientId].every(Boolean)
) {
  throw new Error(
    "Set FITNESS_GATEWAY_URL, KEYCLOAK_ISSUER and KEYCLOAK_CLIENT_ID together, or omit all three for a device journal.",
  );
}
for (const value of [issuer, gateway].filter(Boolean)) {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" &&
      !(serve && local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Use an HTTPS service URL. Local development also supports HTTP loopback addresses.",
    );
  }
}
await mkdir(path.join(dist, "assets"), { recursive: true });
await cp(path.join(root, "public"), dist, { recursive: true });
await writeFile(
  path.join(dist, "index.html"),
  await readFile(path.join(root, "index.html")),
);
await build({
  absWorkingDir: root,
  entryPoints: ["src/app.jsx"],
  outfile: "dist/assets/app.js",
  bundle: true,
  external: ["/assets/*"],
  minify: true,
  jsx: "automatic",
  target: ["es2022"],
  define: {
    "process.env.NODE_ENV": '"production"',
    __FITNESS_CONFIG__: JSON.stringify({
      gateway: serve ? "" : gateway,
      issuer,
      clientId,
    }),
  },
});
console.log("Built Paceform in frontend/dist.");

if (serve) {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
    ".png": "image/png",
  };
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      if (url.pathname.startsWith("/api/")) {
        if (!gateway) {
          response.writeHead(503).end();
          return;
        }
        const headers = new Headers();
        for (const name of ["authorization", "content-type", "accept"]) {
          if (request.headers[name]) headers.set(name, request.headers[name]);
        }
        const hasBody = request.method === "POST";
        const upstream = await fetch(gateway + url.pathname + url.search, {
          method: request.method,
          headers,
          redirect: "error",
          ...(hasBody ? { body: request, duplex: "half" } : {}),
          signal: AbortSignal.timeout(15000),
        });
        response.writeHead(upstream.status, {
          "Content-Type":
            upstream.headers.get("content-type") || "application/json",
          "Cache-Control": "no-store",
        });
        response.end(Buffer.from(await upstream.arrayBuffer()));
        return;
      }
      const file = path.resolve(
        dist,
        "." +
          decodeURIComponent(
            url.pathname === "/" ? "/index.html" : url.pathname,
          ),
      );
      if (!file.startsWith(dist + path.sep)) {
        response.writeHead(404).end();
        return;
      }
      let contents;
      try {
        contents = await readFile(file);
      } catch {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
      });
      response.end(contents);
    } catch {
      response.writeHead(502).end();
    }
  });
  const port = Number(process.env.PORT || 5173);
  server.listen(port, "127.0.0.1", () =>
    console.log("Paceform is running at http://localhost:" + port),
  );
}
