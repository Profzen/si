import "dotenv/config";
import pg from "pg";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function runAtomicEntry(code) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(
      `SELECT id, status FROM tickets WHERE public_code = $1 FOR UPDATE`,
      [code]
    );
    const ticket = res.rows[0];
    if (!ticket) {
      await client.query("COMMIT");
      return "invalid";
    }
    if (ticket.status === "emis") {
      await client.query(
        `UPDATE tickets SET status = 'utilise', inside_now = TRUE, first_entry_at = NOW() WHERE id = $1 AND status = 'emis'`,
        [ticket.id]
      );
      await client.query("COMMIT");
      return "entry_granted";
    }
    await client.query("COMMIT");
    return "already_used";
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

try {
  // 1. Verify official settings & 6 pass types in Neon
  const settingsRes = await pool.query("SELECT * FROM event_settings WHERE id = 1");
  const passesRes = await pool.query("SELECT name, price_fcfa FROM pass_types WHERE active = TRUE ORDER BY sort_order ASC");
  console.log("Event settings:", {
    date: settingsRes.rows[0]?.event_date_label,
    location: settingsRes.rows[0]?.event_location,
    whatsapp: settingsRes.rows[0]?.whatsapp_number,
    secondaryContact: settingsRes.rows[0]?.secondary_contact,
  });
  console.log("Active pass types:", passesRes.rows);

  if (passesRes.rowCount !== 6) {
    throw new Error(`Expected 6 pass types, got ${passesRes.rowCount}`);
  }

  // 2. Atomic double-entry concurrency test (with clean teardown)
  const testCode = `AEEMT-TEST-${Date.now().toString().slice(-4)}`;
  const inserted = await pool.query(
    `INSERT INTO tickets (public_code, participant_name, pass_label, amount_fcfa, issued_by_user_id, issued_by_name)
     VALUES ($1, 'Test Concurrence', 'Licence', 5000, 'test-runner', 'Test Runner')
     RETURNING id`,
    [testCode]
  );
  const ticketId = inserted.rows[0].id;

  try {
    const [r1, r2] = await Promise.all([runAtomicEntry(testCode), runAtomicEntry(testCode)]);
    console.log("Concurrent scan results:", [r1, r2]);
    const sorted = [r1, r2].sort().join(",");
    if (sorted !== "already_used,entry_granted") {
      throw new Error(`Atomic lock failed! Expected already_used,entry_granted got ${sorted}`);
    }
    console.log("Atomic concurrency check: PASS (exactement 1 entrée accordée, 1 refusée)");
  } finally {
    await pool.query("DELETE FROM tickets WHERE id = $1", [ticketId]);
  }

  // 3. PDF + QR generation sanity check
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 340]);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qrPng = await QRCode.toBuffer(testCode, { type: "png", width: 240 });
  const qrImg = await pdfDoc.embedPng(qrPng);
  page.drawText("AEEMT-FSS TEST", { x: 24, y: 300, size: 16, font, color: rgb(0.1, 0.12, 0.16) });
  page.drawImage(qrImg, { x: 400, y: 120, width: 140, height: 140 });
  const bytes = await pdfDoc.save();
  const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
  if (header !== "%PDF-" || bytes.length < 2000) {
    throw new Error(`Invalid PDF output (${header}, ${bytes.length} bytes)`);
  }
  console.log(`PDF + QR generation check: PASS (${bytes.length} bytes, header=${header})`);
} finally {
  await pool.end();
}
