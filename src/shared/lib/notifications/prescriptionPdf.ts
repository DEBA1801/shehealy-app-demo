import type {
  EmailNotificationPayloadMap,
  PrescriptionMedicationEmailValue,
} from '@/src/shared/lib/notifications/types';

type PrescriptionPayload = EmailNotificationPayloadMap['patient_prescription_pdf'];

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

function pushWrappedLineSet(
  lines: PdfLine[],
  text: string,
  options?: {
    font?: PdfLine['font'];
    fontSize?: number;
    maxChars?: number;
    preserveEmpty?: boolean;
  }
): void {
  const font = options?.font ?? 'F1';
  const fontSize = options?.fontSize ?? DEFAULT_FONT_SIZE;
  const wrapped = wrapText(text, options?.maxChars ?? DEFAULT_MAX_CHARS);

  if (wrapped.length === 0) {
    if (options?.preserveEmpty) {
      lines.push({ text: '', font, fontSize });
    }
    return;
  }

  for (const entry of wrapped) {
    lines.push({ text: entry, font, fontSize });
  }
}

function appendSection(
  lines: PdfLine[],
  title: string,
  values: string[],
  emptyFallback: string
): void {
  lines.push({ text: '', font: 'F1', fontSize: DEFAULT_FONT_SIZE });
  lines.push({ text: title, font: 'F2', fontSize: 13 });

  const presentValues = values.map((value) => value.trim()).filter(Boolean);
  const sectionValues = presentValues.length > 0 ? presentValues : [emptyFallback];

  for (const value of sectionValues) {
    pushWrappedLineSet(lines, value, { maxChars: 80 });
  }
}

function formatMedicationRow(row: PrescriptionMedicationEmailValue): string {
  const segments = [
    row.medicine.trim() || 'Medicine not specified',
    row.dosage.trim() ? `Dosage: ${row.dosage.trim()}` : null,
    row.frequency.trim() ? `Frequency: ${row.frequency.trim()}` : null,
    row.duration.trim() ? `Duration: ${row.duration.trim()}` : null,
  ].filter((segment): segment is string => Boolean(segment));

  return segments.join(' | ');
}

function buildPrescriptionLines(payload: PrescriptionPayload): PdfLine[] {
  const lines: PdfLine[] = [];

  lines.push({ text: 'SheHealy Prescription', font: 'F2', fontSize: 22 });
  lines.push({
    text: `Appointment ${payload.appointment_id.slice(0, 8).toUpperCase()} | ${payload.appointment_type}`,
    font: 'F1',
    fontSize: 11,
  });
  lines.push({ text: '', font: 'F1', fontSize: DEFAULT_FONT_SIZE });

  appendSection(
    lines,
    'Appointment Summary',
    [
      `Patient: ${payload.patient_name}`,
      `Doctor: ${payload.doctor_name}`,
      `Date and time: ${formatPdfDateTime(payload.starts_at)}${
        payload.ends_at ? ` to ${formatPdfDateTime(payload.ends_at)}` : ''
      }`,
      `Mode: ${payload.consultation_mode}`,
      payload.location_label ? `Location: ${payload.location_label}` : '',
    ],
    'Appointment details are not available.'
  );

  appendSection(
    lines,
    'Present Concerns & Diagnosis',
    [
      payload.presenting_concern ? `Present concerns: ${payload.presenting_concern}` : '',
      payload.clinical_observations ? `Diagnosis: ${payload.clinical_observations}` : '',
    ],
    'No presenting concern or diagnosis has been recorded.'
  );

  appendSection(
    lines,
    'Care Plan & Additional Notes',
    [
      payload.care_plan ? `Care plan: ${payload.care_plan}` : '',
      payload.additional_notes ? `Additional notes: ${payload.additional_notes}` : '',
      payload.booking_note ? `Booking note: ${payload.booking_note}` : '',
      payload.follow_up_at ? `Recommended follow-up: ${formatPdfDateTime(payload.follow_up_at)}` : '',
    ],
    'No additional care plan notes have been recorded.'
  );

  appendSection(
    lines,
    'Medication',
    payload.medications.map(formatMedicationRow),
    'No medicines were added to this prescription.'
  );

  lines.push({ text: '', font: 'F1', fontSize: DEFAULT_FONT_SIZE });
  pushWrappedLineSet(
    lines,
    `Generated from the SheHealy doctor portal on ${formatPdfDateTime(new Date().toISOString())}.`,
    { fontSize: 10, maxChars: 92 }
  );

  return lines;
}

function buildPageStreams(lines: PdfLine[]): string[] {
  const pages: string[] = [];
  let pageCommands: string[] = [];
  let y = PAGE_HEIGHT - PAGE_MARGIN_TOP;

  for (const line of lines) {
    const lineHeight = line.fontSize + DEFAULT_LINE_GAP;

    if (y - lineHeight < PAGE_MARGIN_BOTTOM) {
      pages.push(pageCommands.join('\n'));
      pageCommands = [];
      y = PAGE_HEIGHT - PAGE_MARGIN_TOP;
    }

    if (line.text.length > 0) {
      pageCommands.push(
        `BT /${line.font} ${line.fontSize} Tf ${PAGE_MARGIN_X} ${y} Td (${escapePdfText(line.text)}) Tj ET`
      );
    }

    y -= lineHeight;
  }

  pages.push(pageCommands.join('\n'));
  return pages;
}

function buildPdfDocument(pageStreams: string[]): Buffer {
  const objectMap = new Map<number, string>();
  const catalogId = 1;
  const pagesId = 2;
  const regularFontId = 3;
  const boldFontId = 4;
  let nextObjectId = 5;
  const pageIds: number[] = [];

  objectMap.set(catalogId, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objectMap.set(pagesId, '');
  objectMap.set(
    regularFontId,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  );
  objectMap.set(
    boldFontId,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
  );

  for (const stream of pageStreams) {
    const contentId = nextObjectId++;
    const pageId = nextObjectId++;
    const length = Buffer.byteLength(stream, 'utf8');

    objectMap.set(
      contentId,
      `<< /Length ${length} >>\nstream\n${stream}\nendstream`
    );
    objectMap.set(
      pageId,
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objectMap.set(
    pagesId,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  );

  let document = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let objectId = 1; objectId < nextObjectId; objectId += 1) {
    offsets[objectId] = Buffer.byteLength(document, 'utf8');
    document += `${objectId} 0 obj\n${objectMap.get(objectId) ?? '<<>>'}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(document, 'utf8');
  document += `xref\n0 ${nextObjectId}\n`;
  document += '0000000000 65535 f \n';

  for (let objectId = 1; objectId < nextObjectId; objectId += 1) {
    document += `${String(offsets[objectId]).padStart(10, '0')} 00000 n \n`;
  }

  document += `trailer\n<< /Size ${nextObjectId} /Root ${catalogId} 0 R >>\n`;
  document += `startxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(document, 'utf8');
}

export function buildPrescriptionPdfBuffer(payload: PrescriptionPayload): Buffer {
  const lines = buildPrescriptionLines(payload);
  const pages = buildPageStreams(lines);
  return buildPdfDocument(pages);
}

export function buildPrescriptionPdfFilename(payload: PrescriptionPayload): string {
  const patientSlug = sanitizeFilenamePart(payload.patient_name) || 'patient';
  const appointmentSlug = payload.appointment_id.slice(0, 8).toLowerCase();
  return `SheHealy-prescription-${patientSlug}-${appointmentSlug}.pdf`;
}
