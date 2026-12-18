import type { FieldDataType, FieldDefinition, OccursMode, SectionType } from '../types/telegram.ts';

const CSV_HEADERS = [
  '구분(SECTION)',
  '필드ID(FIELD_ID)',
  '필드명(LABEL)',
  '타입(TYPE)',
  '길이(LENGTH)',
  '소수점(DECIMAL)',
  '반복모드(OCCURS_MODE)',
  '반복값(OCCURS_VAL)',
  '설명(DESC)',
];

function escapeCsvCell(val: string | number | undefined): string {
  const s = val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportFieldsToCsv(fields: FieldDefinition[], filename: string): void {
  const rows = [
    CSV_HEADERS.join(','),
    ...fields.map((f) =>
      [
        escapeCsvCell(f.section),
        escapeCsvCell(f.fieldId),
        escapeCsvCell(f.label),
        escapeCsvCell(f.type),
        escapeCsvCell(f.length),
        escapeCsvCell(f.decimal ?? ''),
        escapeCsvCell(f.occursMode),
        escapeCsvCell(f.occursValue ?? ''),
        escapeCsvCell(f.description ?? ''),
      ].join(',')
    ),
  ];

  // UTF-8 BOM so Korean Excel opens cleanly without mojibake
  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function splitLineAuto(line: string, delimiter: '\t' | ','): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((cell) => cell.trim());
  }
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizeSection(raw: string): SectionType {
  return raw.toUpperCase().includes('HEAD') ? 'HEADER' : 'BODY';
}

function normalizeType(raw: string): FieldDataType {
  const u = raw.toUpperCase();
  if (u === 'NUM' || u === 'N' || u === 'NUMBER' || u === '9') return 'NUM';
  if (u.includes('START') || u === 'OCCURS_START') return 'GROUP_START';
  if (u.includes('END') || u === 'OCCURS_END') return 'GROUP_END';
  return 'CHAR';
}

function normalizeOccurs(raw: string): OccursMode {
  const u = raw.toUpperCase();
  if (u === 'FIXED') return 'FIXED';
  if (u === 'REF' || u === 'REF_FIELD') return 'REF_FIELD';
  return 'NONE';
}

/**
 * Parses CSV or Excel tab-separated (TSV) rows into FieldDefinition items.
 */
export function parseSpreadsheetTextToFields(rawText: string): FieldDefinition[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const delimiter: '\t' | ',' = lines[0].includes('\t') ? '\t' : ',';
  const parsedRows = lines.map((line) => splitLineAuto(line, delimiter));

  // Skip header row if first row looks like column headers
  const firstUpper = parsedRows[0].join(' ').toUpperCase();
  const hasHeader =
    firstUpper.includes('FIELD_ID') ||
    firstUpper.includes('필드ID') ||
    firstUpper.includes('LENGTH') ||
    firstUpper.includes('길이');

  const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows;
  const now = Date.now();

  return dataRows
    .filter((cols) => cols.length >= 2 && cols.some((c) => c.length > 0))
    .map((cols, idx) => {
      // Support both 9-column full export and compact 4-column (FIELD_ID, LABEL, TYPE, LENGTH) Excel paste
      if (cols.length <= 5) {
        const type = normalizeType(cols[2] || 'CHAR');
        return {
          id: `imp_${now}_${idx}`,
          section: 'BODY',
          fieldId: cols[0] || `FIELD_${idx + 1}`,
          label: cols[1] || cols[0] || `필드 ${idx + 1}`,
          type,
          length:
            type === 'GROUP_START' || type === 'GROUP_END'
              ? 0
              : Math.max(0, parseInt(cols[3] || '10', 10) || 10),
          occursMode: 'NONE',
          description: cols[4] || '',
        };
      }

      const type = normalizeType(cols[3] || 'CHAR');
      const dec = parseInt(cols[5] || '', 10);
      return {
        id: `imp_${now}_${idx}`,
        section: normalizeSection(cols[0] || 'BODY'),
        fieldId: cols[1] || `FIELD_${idx + 1}`,
        label: cols[2] || cols[1] || `필드 ${idx + 1}`,
        type,
        length:
          type === 'GROUP_START' || type === 'GROUP_END'
            ? 0
            : Math.max(0, parseInt(cols[4] || '10', 10) || 10),
        decimal: Number.isFinite(dec) && dec > 0 ? dec : undefined,
        occursMode: normalizeOccurs(cols[6] || 'NONE'),
        occursValue: cols[7] || undefined,
        description: cols[8] || undefined,
      };
    });
}
