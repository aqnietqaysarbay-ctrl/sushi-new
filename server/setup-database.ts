import "dotenv/config";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const project = process.cwd();
const databaseFolder = resolve(project, ".pgdata");
const databaseLog = join(databaseFolder, "postgres.log");
const environmentFile = resolve(project, ".env");
const databaseUrl = "postgresql://sushi@127.0.0.1:5433/sushi?schema=public";

function run(command: string, args: string[], quiet = false): string {
  return execFileSync(command, args, {
    cwd: project,
    encoding: "utf8",
    stdio: quiet ? "ignore" : "inherit",
  });
}

function readCommand(command: string, args: string[]): string {
  return execFileSync(command, args, {
    cwd: project,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

async function main(): Promise<void> {
  if (process.env.DATABASE_URL) {
    console.log("Using DATABASE_URL from your environment.");
    return;
  }

  await mkdir(databaseFolder, { recursive: true });
  if (!existsSync(join(databaseFolder, "PG_VERSION"))) {
    console.log("Creating a local PostgreSQL database for Sushi Art...");
    run("initdb", ["-D", databaseFolder, "-U", "sushi", "--auth-local=trust", "--auth-host=trust"]);
  }

  try {
    run("pg_ctl", ["-D", databaseFolder, "status"], true);
  } catch {
    run("pg_ctl", ["-D", databaseFolder, "-o", "-h 127.0.0.1 -p 5433", "-l", databaseLog, "start"]);
  }

  const exists = readCommand("psql", ["-h", "127.0.0.1", "-p", "5433", "-U", "sushi", "-d", "postgres", "-tAc", "SELECT 1 FROM pg_database WHERE datname = 'sushi'"]).trim();
  if (exists !== "1") {
    run("createdb", ["-h", "127.0.0.1", "-p", "5433", "-U", "sushi", "sushi"]);
  }

  let envText = "";
  try {
    envText = await readFile(environmentFile, "utf8");
  } catch {
    // Create a local .env file on first setup.
  }
  if (!/^DATABASE_URL=/m.test(envText)) {
    await writeFile(environmentFile, `${envText.trimEnd()}${envText ? "\n" : ""}DATABASE_URL="${databaseUrl}"\n`, { mode: 0o600 });
  }

  console.log("Local PostgreSQL is ready on 127.0.0.1:5433.");
}

main().catch((error) => {
  console.error("DATABASE SETUP ERROR:", error);
  process.exitCode = 1;
});
