import "dotenv/config";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Erreur: DATABASE_URL manquant dans .env");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });

try {
  const res = await pool.query("SELECT current_database() AS db, version() AS version, NOW() AS now");
  const tables = await pool.query(`
    SELECT table_schema, table_name
    FROM information_schema.tables
    WHERE table_schema IN ('public', 'neon_auth')
    ORDER BY table_schema, table_name
  `);
  console.log("Connexion Neon OK:", {
    database: res.rows[0].db,
    serverTimeUtc: res.rows[0].now,
    postgresVersion: res.rows[0].version.split(",")[0],
    tablesCount: tables.rowCount,
    publicTables: tables.rows.filter((r) => r.table_schema === "public").map((r) => r.table_name),
    neonAuthTables: tables.rows.filter((r) => r.table_schema === "neon_auth").map((r) => r.table_name),
  });
} finally {
  await pool.end();
}
