import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Erreur: DATABASE_URL_UNPOOLED ou DATABASE_URL manquant dans .env");
  process.exit(1);
}

const migrationsDir = path.join(process.cwd(), "migrations");
const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const client = new pg.Client({ connectionString });

try {
  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const appliedRes = await client.query("SELECT version FROM schema_migrations");
  const applied = new Set(appliedRes.rows.map((r) => r.version));

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`[skip] ${file} déjà appliquée`);
      continue;
    }
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    console.log(`[apply] ${file}...`);
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING", [file]);
      await client.query("COMMIT");
      console.log(`[ok] ${file} appliquée`);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }

  console.log("Migrations terminées avec succès.");
} finally {
  await client.end();
}
