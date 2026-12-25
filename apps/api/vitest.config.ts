import { defineConfig } from "vitest/config";

// Las pruebas corren en Node: la lógica de acceso y las rutas no dependen del entorno de Cloudflare.
export default defineConfig({
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"], environment: "node" },
});
