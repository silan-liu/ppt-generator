#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distCli = path.join(rootDir, "dist", "cli.js");

function ensureBuilt() {
  let needsBuild = !fs.existsSync(distCli);
  if (!needsBuild) {
    const distMtime = fs.statSync(distCli).mtimeMs;
    const srcDir = path.join(rootDir, "src");
    for (const entry of fs.readdirSync(srcDir)) {
      if (!entry.endsWith(".ts")) continue;
      if (fs.statSync(path.join(srcDir, entry)).mtimeMs > distMtime) {
        needsBuild = true;
        break;
      }
    }
  }
  if (needsBuild) {
    const res = spawnSync("npm", ["run", "build"], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
  }
}

function main() {
  const rawArgs = process.argv.slice(2);
  let openAfter = false;
  const forwardArgs = [];

  for (const arg of rawArgs) {
    if (arg === "--open") {
      openAfter = true;
    } else {
      forwardArgs.push(arg);
    }
  }

  ensureBuilt();

  const res = spawnSync(process.execPath, [distCli, ...forwardArgs], {
    cwd: process.cwd(),
    encoding: "utf-8",
  });

  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }

  if (openAfter && !forwardArgs.includes("--all-themes")) {
    const match = res.stdout.match(/^\[ok\]\s+(.+?)\s+\(/m);
    if (match?.[1]) {
      const target = path.resolve(process.cwd(), match[1]);
      if (fs.existsSync(target) && process.platform === "darwin") {
        execFileSync("open", [target]);
      }
    }
  }
}

main();
