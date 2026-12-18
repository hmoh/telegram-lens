import { useMemo, useState } from 'react';
import type { EncodingType, MessageModel } from '../types/telegram.ts';
import { decodeByteRange } from '../utils/byteCodec.ts';
import { parseFlatTelegram } from '../utils/telegramParser.ts';

interface HexInspectorViewProps {
  model: MessageModel;
  allModels: MessageModel[];
  rawPayload: string;
  encoding: EncodingType;
}

export function HexInspectorView({
  model,
  allModels,
  rawPayload,
  encoding,
}: HexInspectorViewProps) {
  const [selectedFieldUid, setSelectedFieldUid] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      parseFlatTelegram(rawPayload, model, allModels, encoding, {
        stripNewlines: false,
      }),
    [rawPayload, model, allModels, encoding]
  );

  const selectedField = useMemo(
    () => summary.results.find((r) => r.uid === selectedFieldUid) ?? null,
    [summary.results, selectedFieldUid]
  );

  const rows = useMemo(() => {
    const bytes = summary.rawBytes;
    const chunkSize = 16;
    const out: {
      offset: number;
      byteIndices: number[];
      decodedLine: string;
    }[] = [];

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const end = Math.min(bytes.length, offset + chunkSize);
      const byteIndices: number[] = [];
      for (let i = offset; i < end; i++) {
        byteIndices.push(i);
      }
      const rawLine = decodeByteRange(bytes, offset, end, encoding).replace(
        /[\r\n\t\x00-\x1f]/g,
        '.'
      );
      out.push({ offset, byteIndices, decodedLine: rawLine });
    }
    return out;
  }, [summary.rawBytes, encoding]);

  const findFieldForByte = (byteIdx: number) =>
    summary.results.find(
      (r) => byteIdx >= r.byteStart && byteIdx < r.byteEnd
    );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Field Index Selector */}
        <section className="xl:col-span-4 bg-[#0F172A] border border-[#293548] rounded-md overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#293548] flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              필드 오프셋 목록 ({summary.results.length})
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
              총 {summary.totalActualBytes}B
            </span>
          </div>

          <div className="max-h-[560px] overflow-y-auto divide-y divide-[#1E293B]">
            {summary.results.map((r) => {
              const active = r.uid === selectedFieldUid;
              return (
                <button
                  key={r.uid}
                  type="button"
                  onClick={() => setSelectedFieldUid(r.uid)}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                    active ? 'bg-[#162032]' : 'hover:bg-[#162032]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-white truncate">
                      {r.fieldDef.fieldId}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] truncate">
                      {r.fieldDef.label}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-[11px] text-[#38BDF8] shrink-0">
                    {r.byteStart}~{r.byteEnd}B ({r.actualByteLength}B)
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: 16-Byte HEX Matrix */}
        <section className="xl:col-span-8 bg-[#0F172A] border border-[#293548] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-white">
              16바이트 HEX · {encoding.toUpperCase()} 인스펙터
            </h2>
            {selectedField && (
              <div className="text-xs font-mono tabular-nums text-[#38BDF8]">
                {selectedField.fieldDef.fieldId} · [{selectedField.byteStart}~
                {selectedField.byteEnd}B] · {selectedField.trimmedValue || '(공백)'}
              </div>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="border border-dashed border-[#293548] rounded py-12 text-center text-xs text-[#64748B]">
              표시할 바이트 데이터가 없습니다. `전문 파서` 탭에서 원문을 입력하거나
              샘플 전문을 생성하세요.
            </div>
          ) : (
            <div className="bg-[#162032] border border-[#293548] rounded p-3 overflow-x-auto font-mono text-xs space-y-1">
              <div className="flex items-center gap-4 text-[11px] text-[#64748B] pb-1.5 border-b border-[#293548]">
                <span className="w-16 shrink-0">OFFSET</span>
                <span className="flex-1 min-w-[380px]">
                  00 01 02 03 04 05 06 07 · 08 09 0A 0B 0C 0D 0E 0F
                </span>
                <span className="w-40 shrink-0">DECODED</span>
              </div>

              {rows.map((row) => (
                <div key={row.offset} className="flex items-center gap-4 leading-6">
                  <span className="w-16 shrink-0 text-[#64748B] tabular-nums">
                    0x{row.offset.toString(16).toUpperCase().padStart(4, '0')}
                  </span>

                  <div className="flex-1 min-w-[380px] flex flex-wrap gap-x-1.5">
                    {row.byteIndices.map((byteIdx) => {
                      const hex = summary.rawBytes[byteIdx]
                        .toString(16)
                        .toUpperCase()
                        .padStart(2, '0');
                      const isInSelected =
                        selectedField &&
                        byteIdx >= selectedField.byteStart &&
                        byteIdx < selectedField.byteEnd;

                      return (
                        <button
                          key={byteIdx}
                          type="button"
                          onClick={() => {
                            const match = findFieldForByte(byteIdx);
                            if (match) setSelectedFieldUid(match.uid);
                          }}
                          className={`px-1 rounded-[2px] tabular-nums transition-colors ${
                            isInSelected
                              ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                              : 'text-[#CBD5E1] hover:bg-[#293548]'
                          }`}
                        >
                          {hex}
                        </button>
                      );
                    })}
                  </div>

                  <span className="w-40 shrink-0 text-[#94A3B8] truncate">
                    {row.decodedLine}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
