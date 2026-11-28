// `npm run desktop:dev`: opens the desktop window on a running `npm run dev`
// server (http://localhost:3000, or DESKTOP_DEV_URL) for hot reload.
process.env.DESKTOP_DEV_URL ||= "http://localhost:3000";
require("./main.cjs");
