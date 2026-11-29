// Keep Lovable's managed Vite/TanStack configuration.
// SPA mode emits a static shell that GitHub Pages can serve.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    spa: {
      enabled: true,
    },
    // Preserve the existing server entry for Lovable's own preview/runtime.
    server: { entry: "server" },
  },
});
