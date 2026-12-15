import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

// The production build used by the end-to-end tests. It is the normal production build plus the
// component gallery, which the browser tests use to exercise every component. Deployments use
// `npm run build`, which never includes the gallery.
const require = createRequire(import.meta.url);

function run(script: string, args: string[]) {
  const result = spawnSync(process.execPath, [require.resolve(script), ...args], {
    stdio: "inherit",
    env: { ...process.env, ENABLE_COMPONENT_GALLERY: "1" },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("prisma/build/index.js", ["generate"]);
run("next/dist/bin/next", ["build"]);
