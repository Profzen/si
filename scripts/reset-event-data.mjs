import "dotenv/config";
import pg from "pg";

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL manquant.");
  process.exit(1);
}

const client = new pg.Client({ connectionString });
await client.connect();

try {
  await client.query(
    "TRUNCATE TABLE attendance_events, ticket_events, tickets, finance_entries RESTART IDENTITY CASCADE"
  );
  const counts = await client.query(`
    SELECT
      (SELECT COUNT(*)::int FROM tickets) AS tickets,
      (SELECT COUNT(*)::int FROM ticket_events) AS ticket_events,
      (SELECT COUNT(*)::int FROM attendance_events) AS attendance_events,
      (SELECT COUNT(*)::int FROM finance_entries) AS finance_entries,
      (SELECT COUNT(*)::int FROM admin_profiles) AS admins,
      (SELECT COUNT(*)::int FROM pass_types) AS pass_types
  `);
  console.log("RESET_OK:", counts.rows[0]);
} finally {
  await client.end();
}
