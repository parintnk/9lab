// Create an admin, or reset the password of an existing one.
//   dev:  npm run admin:create -- you@example.com
//   prod: docker compose run --rm migrate node scripts/create-admin.ts you@example.com
import postgres from "postgres";
import { hashPassword, passwordProblem } from "../src/lib/admin-crypto.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes("@")) { console.error("Usage: create-admin.ts <email>"); process.exit(1); }

// read a line from the terminal without echoing it
function askHidden(prompt: string) {
  return new Promise<string>((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin; let s = "";
    stdin.setRawMode?.(true); stdin.resume(); stdin.setEncoding("utf8");
    const onData = (c: string) => {
      for (const ch of c) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") { stdin.setRawMode?.(false); stdin.pause(); stdin.off("data", onData); process.stdout.write("\n"); return resolve(s); }
        if (ch === "\u0003") process.exit(130);
        if (ch === "\u007f") s = s.slice(0, -1); else s += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const pw = process.env.ADMIN_PASSWORD ?? (await askHidden("Password (min 12 chars): "));
const problem = passwordProblem(pw);
if (problem) { console.error(problem); process.exit(1); }
if (!process.env.ADMIN_PASSWORD && (await askHidden("Repeat password: ")) !== pw) { console.error("Passwords don't match"); process.exit(1); }

const sql = postgres(process.env.DATABASE_URL!);
const hash = await hashPassword(pw);
const [row] = await sql`
  insert into admin_user (email, password_hash) values (${email}, ${hash})
  on conflict (email) do update set password_hash = excluded.password_hash
  returning (xmax = 0) as created`;
await sql`delete from admin_session where admin_id = (select id from admin_user where email = ${email})`; // a reset signs out old sessions
console.log(row.created ? `Created admin ${email}` : `Updated password for ${email}`);
await sql.end();
