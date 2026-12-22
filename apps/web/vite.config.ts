import { mkdir, readdir, rename } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import path from "node:path";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";
import { isApiOwned, resolveRedirect } from "@aihot/contracts/http-policy";
import { DEPLOYMENT } from "@aihot/site";

const DEV_API_BASE = new URL(process.env.API_BASE_URL || "http://127.0.0.1:3001");

/** Development stand-in for the merged server: shared redirects and api-owned path forwarding. */
function devEdge(): Plugin {
  return {
    name: "aihot-dev-edge",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const raw = req.url ?? "/";
        const qi = raw.indexOf("?");
        const pathname = qi >= 0 ? raw.slice(0, qi) : raw;
        const search = qi >= 0 ? raw.slice(qi) : "";
        if (pathname.startsWith("/@") || pathname.startsWith("/node_modules/") || pathname.startsWith("/app/") || pathname.startsWith("/__")) return next();
        const decision = resolveRedirect(pathname, search);
        if (decision) {
          for (const [k, v] of Object.entries(decision.headers)) res.setHeader(k, v);
          if (decision.location) res.setHeader("Location", decision.location);
          res.statusCode = decision.status;
          return res.end();
        }
        if (!isApiOwned(pathname)) return next();
        const headers = { ...req.headers };
        // The api sees the Host it gets in production.
        if (DEPLOYMENT.originHost) headers.host = DEPLOYMENT.originHost;
        const upstream = httpRequest(
          { hostname: DEV_API_BASE.hostname, port: DEV_API_BASE.port, path: req.url, method: req.method, headers, timeout: 60_000 },
          (up) => {
            res.writeHead(up.statusCode ?? 502, up.headers);
            up.on("error", () => res.destroy());
            up.pipe(res);
          },
        );
        upstream.on("timeout", () => upstream.destroy(new Error("api proxy timeout")));
        upstream.on("error", () => {
          if (res.headersSent) res.destroy();
          else { res.statusCode = 502; res.end("api unavailable"); }
        });
        res.once("close", () => { if (!res.writableEnded) upstream.destroy(); });
        req.once("aborted", () => upstream.destroy());
        req.pipe(upstream);
      });
    },
  };
}

/**
 * Finds the matching closing brace for the "{" at `openIdx`, or -1 if unbalanced.
 */
function findMatchingBrace(src: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Unwraps `@supports (...) { ... }` inside `@layer properties { ... }` so Tailwind v4's
 * universal `--tw-*` fallback always initializes in modern browsers after `@property` rules are stripped.
 */
function unwrapLayerPropertiesFallback(css: string): string {
  const layerMatch = /@layer\s+properties\s*\{/.exec(css);
  if (!layerMatch) return css;
  const layerOpen = layerMatch.index + layerMatch[0].length - 1;
  const layerClose = findMatchingBrace(css, layerOpen);
  if (layerClose < 0) return css;
  const inner = css.slice(layerOpen + 1, layerClose);
  const supportsMatch = /^\s*@supports\b[^{]*\{/.exec(inner);
  if (!supportsMatch) return css;
  const supOpen = supportsMatch.index + supportsMatch[0].length - 1;
  const supClose = findMatchingBrace(inner, supOpen);
  if (supClose < 0) return css;
  const unwrapped = inner.slice(supOpen + 1, supClose) + inner.slice(supClose + 1);
  return css.slice(0, layerOpen + 1) + unwrapped + css.slice(layerClose);
}

/**
 * Strips @property at-rules from emitted CSS.
 * Tailwind v4 outputs @property declarations that break older WebKit / Safari (< 16.4, such as iOS 15).
 * Unwrapping `@layer properties`'s `@supports` guard ensures `--tw-*` variables (translate, scale,
 * ring, shadow, etc.) still initialize in modern Chromium, Safari 18+, and Firefox.
 */
function cleanLegacyCss(): Plugin {
  return {
    name: "aihot-clean-legacy-css",
    enforce: "post",
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "asset" && typeof file.source === "string" && file.fileName.endsWith(".css")) {
          const stripped = file.source.replace(/@property\s+--tw-[^{]+\{[^}]*\}/g, "");
          file.source = unwrapLayerPropertiesFallback(stripped);
        }
      }
    },
  };
}

/** Generate hidden client SourceMaps and move them out of `client/assets` into private `build/maps`. */
function privateClientSourcemaps(): Plugin {
  return {
    name: "aihot-private-sourcemaps",
    apply: "build",
    configEnvironment(name) {
      // Keep logical assignment and optional chaining out of older Blink shells and stay compatible with Safari/iOS 14+.
      if (name === "client") return { build: { target: ["chrome79", "safari14", "ios14", "firefox104"], sourcemap: "hidden" } };
      return undefined;
    },
    async closeBundle() {
      const env = (this as { environment?: { name?: string; config?: { build?: { outDir?: string; ssr?: unknown } } } }).environment;
      const outDir = env ? (env.name === "client" ? env.config?.build?.outDir : undefined) : undefined;
      if (!outDir) return;
      const assetsDir = path.join(outDir, "assets");
      const mapsDir = path.resolve(outDir, "../maps");
      const entries = await readdir(assetsDir, { recursive: true, withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith(".js.map")) continue;
        const from = path.join(entry.parentPath, entry.name);
        const rel = path.relative(assetsDir, from);
        const to = path.join(mapsDir, rel);
        await mkdir(path.dirname(to), { recursive: true });
        await rename(from, to);
      }
    },
  };
}

export default defineConfig({
  plugins: [devEdge(), tailwindcss(), cleanLegacyCss(), reactRouter(), privateClientSourcemaps()],
  // The modules' pages import the engine's web code by this name (tsconfig.json paths).
  resolve: { alias: { "@aihot/web/": `${path.resolve(import.meta.dirname, "app")}/` } },
  server: { port: 3000, strictPort: true },
  build: {
    cssTarget: ["safari14", "ios14"],
    emptyOutDir: false,
    rolldownOptions: {
      output: {
        // Keep the framework stable across releases and reused shell code in one browser cache
        // entry, including the site and industry packages and the search every page mounts. Feature
        // code shares only with its users: admin pages do not need to download the public feed and
        // article readers. Every file is one more request a new reader makes, so the feed pages'
        // components travel together instead of one file each.
        codeSplitting: {
          groups: [
            { name: "framework", test: /node_modules[\\/](?:react|react-dom|scheduler|react-router|@react-router|cookie|set-cookie-parser|turbo-stream)[\\/]/, priority: 30 },
            { name: "shared", test: /apps[\\/]web[\\/]app[\\/](?:(?!features[\\/]|routes[\\/])|features[\\/]search[\\/])|[\\/](?:industry|site)[\\/]/, minShareCount: 2, priority: 10 },
            { name: "feed", test: /apps[\\/]web[\\/]app[\\/]features[\\/](?:feed[\\/]|hot[\\/]|item[\\/]preview\.)|packages[\\/]contracts[\\/]src[\\/]mentions\.ts$/, minShareCount: 2, priority: 10 },
          ],
        },
      },
    },
  },
});
