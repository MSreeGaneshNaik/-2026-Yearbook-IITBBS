import { defineConfig } from "vite";
// BASE: "/<repo-name>/" for a project site on GitHub Pages, "/" for a user site or custom domain.
export default defineConfig({
  base: process.env.BASE ?? "./",
  build: { target: "es2022", assetsInlineLimit: 0, cssCodeSplit: false, modulePreload: { polyfill: false } },
});
