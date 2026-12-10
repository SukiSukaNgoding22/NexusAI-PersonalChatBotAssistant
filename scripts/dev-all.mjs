import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const npmBin = isWin ? "npm.cmd" : "npm";

const procs = [
  { name: "server", color: "\x1b[35m", args: ["--prefix", "server", "run", "dev"] },
  { name: "web", color: "\x1b[36m", args: ["run", "dev"] },
];

const RESET = "\x1b[0m";
const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, label, color, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`${color}[${label}]${RESET} ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.trim()) {
      target.write(`${color}[${label}]${RESET} ${buffer}\n`);
    }
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill("SIGTERM");
      } catch {
        // Abaikan jika proses sudah berhenti
      }
    }
  }
  setTimeout(() => process.exit(exitCode), 250).unref();
}

for (const proc of procs) {
  const child = spawn(npmBin, proc.args, {
    cwd: process.cwd(),
    shell: isWin,
    stdio: ["inherit", "pipe", "pipe"],
  });

  pipeWithPrefix(child.stdout, proc.name, proc.color, process.stdout);
  pipeWithPrefix(child.stderr, proc.name, proc.color, process.stderr);

  child.on("exit", (code) => {
    if (!shuttingDown && code && code !== 0) {
      console.error(`[dev:all] Proses "${proc.name}" berhenti dengan kode ${code}.`);
      shutdown(code);
    }
  });

  children.push(child);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
