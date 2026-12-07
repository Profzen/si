import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

export interface TicketPdfData {
  publicCode: string;
  participantName: string;
  passLabel: string;
  amountFcfa: number;
  currency: string;
  status: "emis" | "utilise" | "annule";
  issuedAt: string;
  eventTitle: string;
  organizationName: string;
  promotionLabel: string;
  tagline: string;
  eventDateLabel: string;
  eventLocation: string;
  footerNote: string;
}

// pdf-lib StandardFonts use WinAnsi; replace unsupported Unicode chars cleanly
function winAnsiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u202F|\u00A0/g, " ")
    .replace(/\u00B7/g, " - ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

export async function generateTicketPdfBuffer(data: TicketPdfData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Landscape ticket format (approx A5 landscape: 595 x 340 pt)
  const width = 595;
  const height = 340;
  const page = pdfDoc.addPage([width, height]);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const paper = rgb(251 / 255, 248 / 255, 244 / 255);
  const ink = rgb(24 / 255, 32 / 255, 42 / 255);
  const coral = rgb(244 / 255, 126 / 255, 104 / 255);
  const gold = rgb(234 / 255, 181 / 255, 88 / 255);
  const muted = rgb(93 / 255, 97 / 255, 105 / 255);
  const line = rgb(232 / 255, 225 / 255, 218 / 255);
  const white = rgb(1, 1, 1);

  // Background paper
  page.drawRectangle({ x: 0, y: 0, width, height, color: paper });

  // Top accent gradient-like split bar (coral + gold)
  page.drawRectangle({ x: 0, y: height - 10, width: width * 0.68, height: 10, color: coral });
  page.drawRectangle({ x: width * 0.68, y: height - 10, width: width * 0.32, height: 10, color: gold });

  // Right stub panel (ink dark card)
  const stubX = 408;
  page.drawRectangle({ x: stubX, y: 0, width: width - stubX, height: height - 10, color: ink });

  // Dashed divider line
  for (let y = 18; y < height - 22; y += 10) {
    page.drawLine({
      start: { x: stubX, y },
      end: { x: stubX, y: y + 5 },
      thickness: 1,
      color: line,
    });
  }

  // Left main area
  const leftX = 32;
  page.drawText(winAnsiSafe(`${data.organizationName}  |  ${data.promotionLabel}`), {
    x: leftX,
    y: height - 42,
    size: 9,
    font: fontBold,
    color: coral,
  });

  page.drawText(winAnsiSafe(data.eventTitle.toUpperCase()), {
    x: leftX,
    y: height - 72,
    size: 20,
    font: fontBold,
    color: ink,
  });

  // Divider
  page.drawLine({
    start: { x: leftX, y: height - 86 },
    end: { x: stubX - 24, y: height - 86 },
    thickness: 1,
    color: line,
  });

  // Participant
  page.drawText("PARTICIPANT", {
    x: leftX,
    y: height - 108,
    size: 8,
    font: fontBold,
    color: muted,
  });
  page.drawText(winAnsiSafe(data.participantName).slice(0, 38), {
    x: leftX,
    y: height - 129,
    size: 16,
    font: fontBold,
    color: ink,
  });

  // Pass & Amount row
  page.drawText("CATEGORIE DE PASS", {
    x: leftX,
    y: height - 160,
    size: 8,
    font: fontBold,
    color: muted,
  });
  page.drawText(winAnsiSafe(data.passLabel), {
    x: leftX,
    y: height - 178,
    size: 13,
    font: fontBold,
    color: coral,
  });

  page.drawText("MONTANT CONFIRME", {
    x: leftX + 205,
    y: height - 160,
    size: 8,
    font: fontBold,
    color: muted,
  });
  const formattedAmount = `${new Intl.NumberFormat("fr-FR").format(data.amountFcfa)} ${data.currency}`;
  page.drawText(winAnsiSafe(formattedAmount), {
    x: leftX + 205,
    y: height - 178,
    size: 13,
    font: fontBold,
    color: ink,
  });

  // Event Date & Location
  page.drawLine({
    start: { x: leftX, y: height - 196 },
    end: { x: stubX - 24, y: height - 196 },
    thickness: 1,
    color: line,
  });

  page.drawText("DATE & HEURE", {
    x: leftX,
    y: height - 216,
    size: 8,
    font: fontBold,
    color: muted,
  });
  page.drawText(winAnsiSafe(data.eventDateLabel).slice(0, 44), {
    x: leftX,
    y: height - 232,
    size: 10.5,
    font: fontBold,
    color: ink,
  });

  page.drawText("LIEU", {
    x: leftX,
    y: height - 255,
    size: 8,
    font: fontBold,
    color: muted,
  });
  page.drawText(winAnsiSafe(data.eventLocation).slice(0, 48), {
    x: leftX,
    y: height - 271,
    size: 10.5,
    font: fontBold,
    color: ink,
  });

  // Footer note & tagline
  page.drawText(winAnsiSafe(data.footerNote).slice(0, 74), {
    x: leftX,
    y: 34,
    size: 8,
    font: fontRegular,
    color: muted,
  });
  page.drawText(winAnsiSafe(data.tagline).slice(0, 74), {
    x: leftX,
    y: 18,
    size: 7.5,
    font: fontBold,
    color: coral,
  });

  // Right stub: QR code (ONLY opaque publicCode, zero PII!)
  const qrPngBuffer = await QRCode.toBuffer(data.publicCode, {
    type: "png",
    width: 280,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#18202a",
      light: "#ffffff",
    },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  const qrSize = 136;
  const qrX = stubX + (width - stubX - qrSize) / 2;
  const qrY = height - 195;

  // White card behind QR
  page.drawRectangle({
    x: qrX - 8,
    y: qrY - 8,
    width: qrSize + 16,
    height: qrSize + 16,
    color: white,
  });

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  page.drawText("CONTROLE D'ENTREE", {
    x: stubX + 36,
    y: height - 38,
    size: 8.5,
    font: fontBold,
    color: gold,
  });

  // Code label under QR
  page.drawText("CODE DU TICKET", {
    x: stubX + 48,
    y: qrY - 28,
    size: 7.5,
    font: fontBold,
    color: rgb(180 / 255, 186 / 255, 196 / 255),
  });
  page.drawText(winAnsiSafe(data.publicCode), {
    x: stubX + 28,
    y: qrY - 46,
    size: 13,
    font: fontBold,
    color: white,
  });

  // Status badge on stub
  const badgeColor =
    data.status === "annule"
      ? rgb(210 / 255, 58 / 255, 58 / 255)
      : data.status === "utilise"
        ? gold
        : coral;
  const badgeText =
    data.status === "annule"
      ? "TICKET ANNULE"
      : data.status === "utilise"
        ? "DEJA UTILISE"
        : "PASS CONFIRME";

  page.drawRectangle({
    x: stubX + 26,
    y: 44,
    width: width - stubX - 52,
    height: 22,
    color: badgeColor,
  });
  page.drawText(badgeText, {
    x: stubX + 52,
    y: 51,
    size: 8.5,
    font: fontBold,
    color: white,
  });

  page.drawText(winAnsiSafe(`Emis le ${data.issuedAt}`), {
    x: stubX + 38,
    y: 22,
    size: 7.5,
    font: fontRegular,
    color: rgb(170 / 255, 176 / 255, 186 / 255),
  });

  return pdfDoc.save();
}
