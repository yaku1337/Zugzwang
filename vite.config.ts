// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
// @ts-expect-error - plain .mjs script, no type declarations
import { validate, formatReport } from "./scripts/validate-jsx.mjs";

// Custom plugin: validate JSX tag balance on build start and on file save.
// Surfaces "unbalanced <div>" mistakes immediately with a clear file:line:col
// report instead of letting them blow up as opaque "SSR rendering failed".
function jsxBalancePlugin() {
  return {
    name: "lovable:jsx-balance-validator",
    async buildStart(this: { error: (msg: string) => void }) {
      const errors: string[] = await validate("src");
      if (errors.length) this.error(formatReport(errors));
    },
    async handleHotUpdate({
      file,
      server,
    }: {
      file: string;
      server: { ws: { send: (m: unknown) => void } };
    }) {
      if (!/\.(tsx|jsx)$/.test(file)) return;
      const errors: string[] = await validate("src");
      if (errors.length) {
        const msg = formatReport(errors);
        server.ws.send({ type: "error", err: { message: msg, stack: "" } });
        console.error(msg);
      }
    },
  };
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [jsxBalancePlugin()],
  },
});
