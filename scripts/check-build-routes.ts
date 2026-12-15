import { existsSync, readFileSync } from "node:fs";

// Run after `npm run build`: the production build a deployment uses must not contain the
// component gallery (or any other /dev route), which is only for development and browser tests.
const manifestPath = ".next/app-path-routes-manifest.json";

if (!existsSync(manifestPath)) {
  console.error(`${manifestPath} not found. Run \`npm run build\` first.`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, string>;
const devRoutes = Object.values(manifest).filter(
  (route) => route === "/dev" || route.startsWith("/dev/"),
);

if (devRoutes.length > 0) {
  console.error(
    `The production build contains development-only routes: ${devRoutes.join(", ")}.\n` +
      "If you just ran `npm run test:e2e`, run `npm run build` again, which does not include them.",
  );
  process.exit(1);
}

console.log(
  `No development-only routes in the production build (${Object.keys(manifest).length} routes checked).`,
);
