import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const specSchemasDir = path.resolve(currentDir, "..", "scop-spec", "schemas");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@scop-schemas": specSchemasDir,
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: [currentDir, path.resolve(currentDir, "..", "scop-spec")],
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});

