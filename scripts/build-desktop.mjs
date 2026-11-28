// Builds the self-contained Next.js server the desktop app runs:
// .next/standalone with public/ and .next/static copied in, as the standalone
// server only serves those when they sit next to it.
import { execSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";

rmSync(".next/standalone", { recursive: true, force: true });
execSync("npx next build", {
  stdio: "inherit",
  env: { ...process.env, NEXT_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" },
});
cpSync("public", ".next/standalone/public", { recursive: true });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
console.log("Desktop server build ready in .next/standalone");
