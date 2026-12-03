import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const exists = (file) => statSync(join(root, file), { throwIfNoEntry: false })?.isFile();

describe("static files", () => {
  test("the entry, stylesheets and illustrations point at files that exist", () => {
    const html = read("index.html");
    expect(html).toContain('src="/src/main.jsx"');
    for (const [, href] of html.matchAll(/<link[^>]*href="([^"]+)"/g))
      expect(exists("public/" + href.replace(/^\//, "")), href).toBe(true);
    for (const css of readdirSync(join(root, "src/styles"))) {
      for (const [, url] of read("src/styles/" + css).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (/^(https?:|data:|#)/.test(url)) continue;
        expect(url, css).toMatch(/^\/assets\//);
        expect(exists("public" + url), url).toBe(true);
      }
    }
    for (const [, image] of read("src/data/images.js").matchAll(/"(assets\/[^"]+)"/g)) {
      expect(statSync(join(root, "public", image)).size, image).toBeGreaterThan(1000);
    }
  });

  test("production builds ship no source maps and only production deters inspection", () => {
    expect(read("vite.config.js")).toMatch(/sourcemap: false/);
    expect(read("src/main.jsx")).toMatch(/if \(import\.meta\.env\.PROD\) protectProductionBuild\(\)/);
  });

  test("Firebase config lives in one file and the privacy page ships with the app", () => {
    const users = readdirSync(join(root, "src"), { recursive: true }).filter(
      (file) => /\.jsx?$/.test(file) && read("src/" + file).includes("config/firebase-config.js"),
    );
    expect(users).toEqual(["family/cloud.js"]);
    expect(read("privacy.html")).toMatch(/Kebijakan Privasi IqroQu/);
    expect(read("vite.config.js")).toMatch(/privacy: "privacy.html"/);
  });
});
