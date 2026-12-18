import type { EncodingType, FieldDefinition, MessageModel } from '../types/telegram.ts';
import { encodePayloadWithSpans } from './byteCodec.ts';
import { resolveEffectiveFields } from './telegramParser.ts';

function padBytes(
  raw: string,
  targetLength: number,
  align: 'left' | 'right',
  padChar: string,
  encoding: EncodingType
): string {
  if (targetLength <= 0) return '';
  let current = raw;
  let bytesLen = encodePayloadWithSpans(current, encoding).bytes.length;

  // Truncate char-by-char if too long without splitting multibyte chars
  while (bytesLen > targetLength && current.length > 0) {
    current = current.slice(0, -1);
    bytesLen = encodePayloadWithSpans(current, encoding).bytes.length;
  }

  const diff = Math.max(0, targetLength - bytesLen);
  const padding = padChar.repeat(diff);
  return align === 'right' ? `${padding}${current}` : `${current}${padding}`;
}

function guessSampleValue(field: FieldDefinition, iterIdx?: number): string {
  const id = field.fieldId.toUpperCase();
  const suffix = iterIdx !== undefined ? String(iterIdx) : '';

  if (id.includes('SYS_ID') || id === 'SYS') return 'MCA';
  if (id.includes('INST')) return 'BC01';
  if (id.includes('MSG_TYPE')) return '0210';
  if (id.includes('TR_CD')) return 'TR10010001';
  if (id.includes('GUID')) return 'MCA20261218103000000001';
  if (id.includes('RSP_CD') || id.includes('RES_CD')) return '0000';
  if (id.includes('_DT') || id.includes('DATE')) return '20261218';
  if (id.includes('CURR')) return 'KRW';
  if (id.includes('BANK')) return '088';
  if (id.includes('ACNO')) return '110234567890';
  if (id.includes('NM') || id.includes('NAME')) return `홍길동${suffix}`;
  if (id.includes('YN')) return 'N';
  if (id.includes('CNT') || id.includes('COUNT')) return '2';
  if (id.includes('AMT')) return iterIdx ? `${iterIdx * 25000}` : '150000';
  if (field.type === 'NUM') return '1';
  return `${field.fieldId}${suffix}`;
}

function findMatchingGroupEnd(fields: FieldDefinition[], startIndex: number): number {
  let depth = 0;
  for (let i = startIndex; i < fields.length; i++) {
    if (fields[i].type === 'GROUP_START') depth++;
    else if (fields[i].type === 'GROUP_END') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return fields.length;
}

export function buildSamplePayloadFromModel(
  model: MessageModel,
  allModels: MessageModel[],
  encoding: EncodingType
): string {
  const effectiveFields = resolveEffectiveFields(model, allModels);
  const generatedValuesById: Record<string, string> = {};
  const chunks: { fieldId: string; length: number; value: string }[] = [];

  function emitBlock(block: FieldDefinition[], iterIdx?: number) {
    let i = 0;
    while (i < block.length) {
      const f = block[i];
      if (f.type === 'GROUP_START') {
        const endIdx = findMatchingGroupEnd(block, i);
        const inner = block.slice(i + 1, endIdx);
        let repeat = 2;
        if (f.occursMode === 'FIXED') {
          repeat = Math.max(0, Math.min(20, parseInt(f.occursValue || '2', 10) || 0));
        } else if (f.occursMode === 'REF_FIELD') {
          const refKey = (f.occursValue || '').trim();
          const refVal = generatedValuesById[refKey];
          const n = refVal ? parseInt(refVal.trim(), 10) : 2;
          repeat = Number.isFinite(n) ? Math.max(0, Math.min(20, n)) : 2;
        }
        for (let iter = 1; iter <= repeat; iter++) {
          emitBlock(inner, iter);
        }
        i = endIdx + 1;
        continue;
      }
      if (f.type === 'GROUP_END') {
        i++;
        continue;
      }

      const seed = guessSampleValue(f, iterIdx);
      const formatted =
        f.type === 'NUM'
          ? padBytes(seed, f.length, 'right', '0', encoding)
          : padBytes(seed, f.length, 'left', ' ', encoding);

      generatedValuesById[f.fieldId] = formatted;
      chunks.push({ fieldId: f.fieldId, length: f.length, value: formatted });
      i++;
    }
  }

  emitBlock(effectiveFields);

  const totalBytes = chunks.reduce(
    (sum, c) => sum + encodePayloadWithSpans(c.value, encoding).bytes.length,
    0
  );

  // Auto-update TOT_LEN or MSG_LEN field at start if present
  return chunks
    .map((c, idx) => {
      const upper = c.fieldId.toUpperCase();
      if (
        idx === 0 &&
        (upper === 'TOT_LEN' || upper === 'MSG_LEN' || upper === 'LEN')
      ) {
        return String(totalBytes).padStart(c.length, '0').slice(-c.length);
      }
      return c.value;
    })
    .join('');
}
