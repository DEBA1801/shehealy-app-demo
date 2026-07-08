import type {
  EmailNotificationPayloadMap,
  PrescriptionMedicationEmailValue,
} from '@/src/shared/lib/notifications/types';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';

type PrescriptionPayload = EmailNotificationPayloadMap['healie_prescription_pdf'];

type PdfLine = {
  text: string;
  font: 'F1' | 'F2';
  fontSize: number;
};

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const PAGE_MARGIN_X = 54;
const PAGE_MARGIN_TOP = 56;
const PAGE_MARGIN_BOTTOM = 56;
const DEFAULT_FONT_SIZE = 11;
const DEFAULT_LINE_GAP = 6;
const DEFAULT_MAX_CHARS = 86;

function formatPdfDateTime(value: string | null): string {
  if (!value) {
    return 'Not provided';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Not provided';
  }

  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function wrapText(text: string, maxChars = DEFAULT_MAX_CHARS): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return [];
  }

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;

    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
    }

    if (word.length <= maxChars) {
      current = word;
      continue;
    }

    let remaining = word;
    while (remaining.length > maxChars) {
      lines.push(remaining.slice(0, maxChars - 1) + '-');
      remaining = remaining.slice(maxChars - 1);
    }
    current = remaining;
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

interface LogoData {
  width: number;
  height: number;
  rgb: Buffer;
  alpha: Buffer;
}

function parsePng(buffer: Buffer): LogoData {
  if (buffer.readUInt32BE(0) !== 0x89504E47 || buffer.readUInt32BE(4) !== 0x0D0A1A0A) {
    throw new Error('Not a PNG');
  }

  let width = 0;
  let height = 0;
  const idatBuffers: Buffer[] = [];

  let offset = 8;
  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) break;
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    
    if (offset + 8 + length > buffer.length) break;
    const data = buffer.subarray(offset + 8, offset + 8 + length);

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const depth = data[8];
      const colorType = data[9];
      if (depth !== 8 || colorType !== 6) {
        throw new Error(`Unsupported PNG format. Depth=${depth}, ColorType=${colorType}. Expected Depth=8, ColorType=6.`);
      }
    } else if (type === 'IDAT') {
      idatBuffers.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }

  const idat = Buffer.concat(idatBuffers);
  const decompressed = zlib.inflateSync(idat);

  const bytesPerPixel = 4; // RGBA
  const rowWidth = width * bytesPerPixel;

  const rawPixels = Buffer.alloc(width * height * bytesPerPixel);
  let srcOffset = 0;
  let destOffset = 0;

  const prevRow = Buffer.alloc(rowWidth);
  const currentRow = Buffer.alloc(rowWidth);

  for (let y = 0; y < height; y++) {
    if (srcOffset >= decompressed.length) break;
    const filterType = decompressed[srcOffset];
    srcOffset += 1;

    const rowBytes = decompressed.subarray(srcOffset, srcOffset + rowWidth);
    srcOffset += rowWidth;

    for (let x = 0; x < rowWidth; x++) {
      const rawByte = rowBytes[x];
      const a = x >= bytesPerPixel ? currentRow[x - bytesPerPixel] : 0;
      const b = prevRow[x];
      const c = x >= bytesPerPixel ? prevRow[x - bytesPerPixel] : 0;

      let val = 0;
      if (filterType === 0) {
        val = rawByte;
      } else if (filterType === 1) {
        val = (rawByte + a) & 0xFF;
      } else if (filterType === 2) {
        val = (rawByte + b) & 0xFF;
      } else if (filterType === 3) {
        val = (rawByte + Math.floor((a + b) / 2)) & 0xFF;
      } else if (filterType === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        let pr = 0;
        if (pa <= pb && pa <= pc) pr = a;
        else if (pb <= pc) pr = b;
        else pr = c;
        val = (rawByte + pr) & 0xFF;
      }
      currentRow[x] = val;
    }

    currentRow.copy(rawPixels, destOffset);
    destOffset += rowWidth;
    currentRow.copy(prevRow);
  }

  const rgbBuffer = Buffer.alloc(width * height * 3);
  const alphaBuffer = Buffer.alloc(width * height);

  for (let i = 0; i < width * height; i++) {
    rgbBuffer[i * 3] = rawPixels[i * 4];
    rgbBuffer[i * 3 + 1] = rawPixels[i * 4 + 1];
    rgbBuffer[i * 3 + 2] = rawPixels[i * 4 + 2];
    alphaBuffer[i] = rawPixels[i * 4 + 3];
  }

  return {
    width,
    height,
    rgb: zlib.deflateSync(rgbBuffer),
    alpha: zlib.deflateSync(alphaBuffer),
  };
}

function loadLogoData(): LogoData | null {
  const possiblePaths = [
    join(process.cwd(), 'public/images/Logo/Shehealy-Logo.png'),
    join(process.cwd(), 'public/images/Logo/SheHealy-Logo.png'),
    join(process.cwd(), 'Shehealy-Logo.png'),
  ];

  let logoBuffer: Buffer | null = null;
  for (const p of possiblePaths) {
    if (existsSync(p)) {
      try {
        logoBuffer = readFileSync(p);
        break;
      } catch (err) {
        // ignore
      }
    }
  }

  if (!logoBuffer) {
    return null;
  }

  try {
    return parsePng(logoBuffer);
  } catch (err) {
    console.error('Failed to parse logo PNG:', err);
    return null;
  }
}

class PdfPageBuilder {
  private pages: string[] = [];
  private currentCommands: string[] = [];
  private y: number = PAGE_HEIGHT - PAGE_MARGIN_TOP;
  private pageNum: number = 1;
  private payload: PrescriptionPayload;
  private hasLogoImage: boolean;

  constructor(payload: PrescriptionPayload, hasLogoImage: boolean) {
    this.payload = payload;
    this.hasLogoImage = hasLogoImage;
  }

  private startNewPage() {
    this.pages.push(this.currentCommands.join('\n'));
    this.currentCommands = [];
    this.pageNum += 1;
    this.y = PAGE_HEIGHT - PAGE_MARGIN_TOP - 40;
    this.drawHeader(false);
  }

  public ensureSpace(needed: number) {
    if (this.y - needed < PAGE_MARGIN_BOTTOM) {
      this.startNewPage();
    }
  }

  public drawHeader(isFirstPage: boolean) {
    // Top brand accent line on every page
    this.currentCommands.push('0.68 0.53 0.94 rg');
    this.currentCommands.push(`54 ${PAGE_HEIGHT - 12} 504 6 re f`);

    if (isFirstPage) {
      if (this.hasLogoImage) {
        // Draw the shehealy logo image!
        // Aspect ratio is 10:3. Height=27, width=90.
        // It fits at x=54, y=724.
        this.currentCommands.push('q');
        this.currentCommands.push('90 0 0 27 54 724 cm');
        this.currentCommands.push('/Logo Do');
        this.currentCommands.push('Q');
      } else {
        // Fallback: First page logo design: overlapping stylized leaf shapes
        // Lilac leaf:
        this.currentCommands.push('0.68 0.53 0.94 rg');
        this.currentCommands.push('60 742 m 50 732 50 722 60 722 c 70 722 70 732 60 742 c h f');
        // Rose leaf:
        this.currentCommands.push('0.97 0.85 0.92 rg');
        this.currentCommands.push('68 742 m 58 732 58 722 68 722 c 78 722 78 732 68 742 c h f');

        // Brand text title next to logo
        this.currentCommands.push(`BT /F2 18 Tf 0.19 0.16 0.25 rg 84 733 Td (SheHealy) Tj ET`);
      }

      // Brand tagline below the logo
      const tagline = 'She is Healing Mentaly, Emotionaly and Soulfully';
      this.currentCommands.push(`BT /F1 8 Tf 0.42 0.38 0.47 rg 54 712 Td (${escapePdfText(tagline)}) Tj ET`);

      // Right-aligned header titles
      this.currentCommands.push(`BT /F2 16 Tf 0.68 0.53 0.94 rg 440 733 Td (PRESCRIPTION) Tj ET`);
      const apptIdLabel = `ID: ${this.payload.appointment_id.slice(0, 8).toUpperCase()}`;
      this.currentCommands.push(`BT /F1 8.5 Tf 0.42 0.38 0.47 rg 440 721 Td (${escapePdfText(apptIdLabel)}) Tj ET`);

      // Under-header divider line
      this.currentCommands.push('0.93 0.89 1.0 RG 0.5 w');
      this.currentCommands.push('54 698 m 558 698 l S');
      this.y = 688;
    } else {
      // Subsequent page simplified header
      this.currentCommands.push(`BT /F2 10 Tf 0.68 0.53 0.94 rg 54 742 Td (SheHealy Prescription) Tj ET`);
      const apptLabel = `Appointment ID: ${this.payload.appointment_id.slice(0, 8).toUpperCase()}`;
      this.currentCommands.push(`BT /F1 8.5 Tf 0.42 0.38 0.47 rg 430 742 Td (${escapePdfText(apptLabel)}) Tj ET`);

      // Under-header divider line
      this.currentCommands.push('0.93 0.89 1.0 RG 0.5 w');
      this.currentCommands.push('54 734 m 558 734 l S');
      this.y = 714;
    }
  }

  public drawMetadataBox() {
    this.ensureSpace(86);
    const boxY = this.y - 82;

    // Fill metadata box with light card background
    this.currentCommands.push('0.99 0.98 1.0 rg');
    this.currentCommands.push(`54 ${boxY} 504 82 re f`);

    // Draw border
    this.currentCommands.push('0.93 0.89 1.0 RG 0.75 w');
    this.currentCommands.push(`54 ${boxY} 504 82 re S`);

    // Column 1 values
    const healieName = escapePdfText(this.payload.healie_name);
    const healerName = escapePdfText(this.payload.healer_name);
    this.currentCommands.push(`BT /F2 8.5 Tf 0.42 0.38 0.47 rg 69 ${boxY + 62} Td (PATIENT) Tj ET`);
    this.currentCommands.push(`BT /F1 10.5 Tf 0.19 0.16 0.25 rg 69 ${boxY + 48} Td (${healieName}) Tj ET`);

    this.currentCommands.push(`BT /F2 8.5 Tf 0.42 0.38 0.47 rg 69 ${boxY + 28} Td (HEALER) Tj ET`);
    this.currentCommands.push(`BT /F1 10.5 Tf 0.19 0.16 0.25 rg 69 ${boxY + 14} Td (${healerName}) Tj ET`);

    // Column 2 values
    const dateStr = escapePdfText(formatPdfDateTime(this.payload.starts_at));
    const consultType = escapePdfText(`${this.payload.appointment_type} (${this.payload.consultation_mode})`);
    
    this.currentCommands.push(`BT /F2 8.5 Tf 0.42 0.38 0.47 rg 310 ${boxY + 62} Td (DATE & TIME) Tj ET`);
    this.currentCommands.push(`BT /F1 10.5 Tf 0.19 0.16 0.25 rg 310 ${boxY + 48} Td (${dateStr}) Tj ET`);

    this.currentCommands.push(`BT /F2 8.5 Tf 0.42 0.38 0.47 rg 310 ${boxY + 28} Td (CONSULTATION TYPE) Tj ET`);
    this.currentCommands.push(`BT /F1 10.5 Tf 0.19 0.16 0.25 rg 310 ${boxY + 14} Td (${consultType}) Tj ET`);

    this.y = boxY - 15;
  }

  public drawSectionHeader(title: string) {
    this.ensureSpace(28);
    const titleY = this.y - 18;

    // Draw left vertical accent bar: x=54, width=3, height=13
    this.currentCommands.push('0.68 0.53 0.94 rg');
    this.currentCommands.push(`54 ${titleY} 3 13 re f`);

    // Draw text title
    this.currentCommands.push(`BT /F2 12 Tf 0.19 0.16 0.25 rg 64 ${titleY + 1.5} Td (${escapePdfText(title)}) Tj ET`);

    this.y = titleY - 10;
  }

  public drawTextSectionItem(label: string, value: string) {
    // Draw label
    this.ensureSpace(16);
    this.y -= 14;
    this.currentCommands.push(`BT /F2 9.5 Tf 0.42 0.38 0.47 rg 64 ${this.y} Td (${escapePdfText(label)}) Tj ET`);

    // Wrap and draw value lines
    const lines = wrapText(value, 84);
    for (const line of lines) {
      this.ensureSpace(15);
      this.y -= 13;
      this.currentCommands.push(`BT /F1 10.5 Tf 0.19 0.16 0.25 rg 64 ${this.y} Td (${escapePdfText(line)}) Tj ET`);
    }
    this.y -= 8;
  }

  public drawFallbackText(text: string) {
    this.ensureSpace(15);
    this.y -= 13;
    this.currentCommands.push(`BT /F1 10 Tf 0.42 0.38 0.47 rg 64 ${this.y} Td (${escapePdfText(text)}) Tj ET`);
    this.y -= 8;
  }

  public drawMedicationsTable(medications: PrescriptionMedicationEmailValue[]) {
    if (medications.length === 0) {
      this.drawFallbackText('No medicines were added to this prescription.');
      return;
    }

    this.ensureSpace(32);
    this.y -= 20;
    const headerY = this.y;

    // Table Header lilac background
    this.currentCommands.push('0.68 0.53 0.94 rg');
    this.currentCommands.push(`54 ${headerY} 504 18 re f`);

    // Column Labels (adjusted x positions)
    this.currentCommands.push(`BT /F2 9 Tf 1.0 1.0 1.0 rg 64 ${headerY + 5} Td (Medicine Name) Tj ET`);
    this.currentCommands.push(`BT /F2 9 Tf 1.0 1.0 1.0 rg 264 ${headerY + 5} Td (Dosage) Tj ET`);
    this.currentCommands.push(`BT /F2 9 Tf 1.0 1.0 1.0 rg 375 ${headerY + 5} Td (Frequency) Tj ET`);
    this.currentCommands.push(`BT /F2 9 Tf 1.0 1.0 1.0 rg 485 ${headerY + 5} Td (Duration) Tj ET`);

    for (const med of medications) {
      const medicine = med.medicine.trim() || 'Medicine not specified';
      const dosage = med.dosage.trim() || 'Not specified';
      const frequency = med.frequency.trim() || 'Not specified';
      const duration = med.duration.trim() || 'Not specified';

      const medNameLines = wrapText(medicine, 32);
      const dosageLines = wrapText(dosage, 16);
      const freqLines = wrapText(frequency, 16);
      const durLines = wrapText(duration, 12);

      const maxLines = Math.max(medNameLines.length, dosageLines.length, freqLines.length, durLines.length);
      const rowHeight = Math.max(maxLines * 13 + 12, 28);

      this.ensureSpace(rowHeight);
      this.y -= rowHeight;
      const rowY = this.y;

      // Divider at bottom of row
      this.currentCommands.push('0.93 0.89 1.0 RG 0.5 w');
      this.currentCommands.push(`54 ${rowY} 558 ${rowY} l S`);

      // Draw medicine name lines
      medNameLines.forEach((line, idx) => {
        const lineY = rowY + rowHeight - 15 - idx * 13;
        this.currentCommands.push(`BT /F2 9.5 Tf 0.19 0.16 0.25 rg 64 ${lineY} Td (${escapePdfText(line)}) Tj ET`);
      });

      // Draw dosage lines
      dosageLines.forEach((line, idx) => {
        const lineY = rowY + rowHeight - 15 - idx * 13;
        this.currentCommands.push(`BT /F1 9.5 Tf 0.19 0.16 0.25 rg 264 ${lineY} Td (${escapePdfText(line)}) Tj ET`);
      });

      // Draw frequency lines
      freqLines.forEach((line, idx) => {
        const lineY = rowY + rowHeight - 15 - idx * 13;
        this.currentCommands.push(`BT /F1 9.5 Tf 0.19 0.16 0.25 rg 375 ${lineY} Td (${escapePdfText(line)}) Tj ET`);
      });

      // Draw duration lines
      durLines.forEach((line, idx) => {
        const lineY = rowY + rowHeight - 15 - idx * 13;
        this.currentCommands.push(`BT /F1 9.5 Tf 0.19 0.16 0.25 rg 485 ${lineY} Td (${escapePdfText(line)}) Tj ET`);
      });
    }

    this.y -= 10;
  }

  public buildPageStreams(): string[] {
    this.pages.push(this.currentCommands.join('\n'));
    this.currentCommands = [];

    const totalPages = this.pages.length;
    return this.pages.map((commands, index) => {
      const pageNum = index + 1;
      const pageFooterCommands: string[] = [];

      // Divider line
      pageFooterCommands.push('0.93 0.89 1.0 RG 0.5 w');
      pageFooterCommands.push('54 50 m 558 50 l S');

      // Left footer info
      const timestamp = formatPdfDateTime(new Date().toISOString());
      const footerText = `Generated from the SheHealy healer portal on ${timestamp}.`;
      pageFooterCommands.push(`BT /F1 8 Tf 0.42 0.38 0.47 rg 54 36 Td (${escapePdfText(footerText)}) Tj ET`);

      // Page numbers right
      const pageLabel = `Page ${pageNum} of ${totalPages}`;
      pageFooterCommands.push(`BT /F1 8 Tf 0.42 0.38 0.47 rg 516 36 Td (${escapePdfText(pageLabel)}) Tj ET`);

      return commands + '\n' + pageFooterCommands.join('\n');
    });
  }
}

function buildPdfDocument(pageStreams: string[], logoData: LogoData | null): Buffer {
  const objectMap = new Map<number, Buffer>();
  const catalogId = 1;
  const pagesId = 2;
  const regularFontId = 3;
  const boldFontId = 4;
  let nextObjectId = 5;
  const pageIds: number[] = [];

  objectMap.set(catalogId, Buffer.from(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`, 'utf8'));
  objectMap.set(pagesId, Buffer.alloc(0)); // will fill later
  objectMap.set(regularFontId, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'utf8'));
  objectMap.set(boldFontId, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>', 'utf8'));

  let logoRgbId = 0;
  let logoAlphaId = 0;

  if (logoData) {
    logoRgbId = nextObjectId++;
    logoAlphaId = nextObjectId++;

    const rgbHeader = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${logoData.width} /Height ${logoData.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask ${logoAlphaId} 0 R /Length ${logoData.rgb.length} >>\nstream\n`,
      'utf8'
    );
    const rgbFooter = Buffer.from('\nendstream', 'utf8');
    objectMap.set(logoRgbId, Buffer.concat([rgbHeader, logoData.rgb, rgbFooter]));

    const alphaHeader = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${logoData.width} /Height ${logoData.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${logoData.alpha.length} >>\nstream\n`,
      'utf8'
    );
    const alphaFooter = Buffer.from('\nendstream', 'utf8');
    objectMap.set(logoAlphaId, Buffer.concat([alphaHeader, logoData.alpha, alphaFooter]));
  }

  for (const stream of pageStreams) {
    const contentId = nextObjectId++;
    const pageId = nextObjectId++;
    const streamBuffer = Buffer.from(stream, 'utf8');
    const length = streamBuffer.length;

    objectMap.set(
      contentId,
      Buffer.concat([
        Buffer.from(`<< /Length ${length} >>\nstream\n`, 'utf8'),
        streamBuffer,
        Buffer.from('\nendstream', 'utf8'),
      ])
    );

    const resources = `<< /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >>${
      logoRgbId ? ` /XObject << /Logo ${logoRgbId} 0 R >>` : ''
    } >>`;

    objectMap.set(
      pageId,
      Buffer.from(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources ${resources} /Contents ${contentId} 0 R >>`,
        'utf8'
      )
    );
    pageIds.push(pageId);
  }

  objectMap.set(
    pagesId,
    Buffer.from(
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
      'utf8'
    )
  );

  // Reconstruct the PDF file
  const buffers: Buffer[] = [Buffer.from('%PDF-1.4\n', 'utf8')];
  const offsets: number[] = [0];

  for (let objectId = 1; objectId < nextObjectId; objectId += 1) {
    // Calculate byte offset of current object
    let currentLength = 0;
    for (const buf of buffers) {
      currentLength += buf.length;
    }
    offsets[objectId] = currentLength;

    const objHeader = Buffer.from(`${objectId} 0 obj\n`, 'utf8');
    const objContent = objectMap.get(objectId) ?? Buffer.alloc(0);
    const objFooter = Buffer.from('\nendobj\n', 'utf8');

    buffers.push(objHeader, objContent, objFooter);
  }

  let finalLength = 0;
  for (const buf of buffers) {
    finalLength += buf.length;
  }
  const xrefOffset = finalLength;

  // Build xref
  let xrefStr = `xref\n0 ${nextObjectId}\n0000000000 65535 f \n`;
  for (let objectId = 1; objectId < nextObjectId; objectId += 1) {
    xrefStr += `${String(offsets[objectId]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${nextObjectId} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  buffers.push(Buffer.from(xrefStr, 'utf8'));

  return Buffer.concat(buffers);
}

export function buildPrescriptionPdfBuffer(payload: PrescriptionPayload): Buffer {
  const logoData = loadLogoData();
  const builder = new PdfPageBuilder(payload, logoData !== null);
  builder.drawHeader(true);
  builder.drawMetadataBox();

  // 1. Present Concerns & Diagnosis Section
  const hasConcerns = Boolean(payload.presenting_concern?.trim() || payload.clinical_observations?.trim());
  builder.drawSectionHeader('Present Concerns & Diagnosis');
  if (hasConcerns) {
    if (payload.presenting_concern?.trim()) {
      builder.drawTextSectionItem('Presenting Concern', payload.presenting_concern);
    }
    if (payload.clinical_observations?.trim()) {
      builder.drawTextSectionItem('Diagnosis / Clinical Observations', payload.clinical_observations);
    }
  } else {
    builder.drawFallbackText('No presenting concern or diagnosis has been recorded.');
  }

  // 2. Care Plan & Additional Notes Section
  const hasCarePlan = Boolean(
    payload.care_plan?.trim() ||
    payload.additional_notes?.trim() ||
    payload.booking_note?.trim() ||
    payload.follow_up_at
  );
  builder.drawSectionHeader('Care Plan & Additional Notes');
  if (hasCarePlan) {
    if (payload.care_plan?.trim()) {
      builder.drawTextSectionItem('Care Plan', payload.care_plan);
    }
    if (payload.additional_notes?.trim()) {
      builder.drawTextSectionItem('Additional Notes', payload.additional_notes);
    }
    if (payload.booking_note?.trim()) {
      builder.drawTextSectionItem('Booking Note', payload.booking_note);
    }
    if (payload.follow_up_at) {
      builder.drawTextSectionItem('Recommended Follow-up', `Follow up scheduled on ${formatPdfDateTime(payload.follow_up_at)}`);
    }
  } else {
    builder.drawFallbackText('No additional care plan notes have been recorded.');
  }

  // 3. Medications Section
  builder.drawSectionHeader('Prescribed Medications');
  builder.drawMedicationsTable(payload.medications);

  const pages = builder.buildPageStreams();
  return buildPdfDocument(pages, logoData);
}

export function buildPrescriptionPdfFilename(payload: PrescriptionPayload): string {
  const healieSlug = sanitizeFilenamePart(payload.healie_name) || 'healie';
  const appointmentSlug = payload.appointment_id.slice(0, 8).toLowerCase();
  return `SheHealy-prescription-${healieSlug}-${appointmentSlug}.pdf`;
}
