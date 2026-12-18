import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  EncodingType,
  MessageModel,
  ParsedFieldResult,
} from '../types/telegram.ts';
import { parseFlatTelegram } from '../utils/telegramParser.ts';

interface ParserWorkbenchViewProps {
  model: MessageModel;
  allModels: MessageModel[];
  rawPayload: string;
  encoding: EncodingType;
  onChangePayload: (value: string) => void;
  onChangeEncoding: (enc: EncodingType) => void;
  onGenerateSample: () => void;
}

type StatusFilter = 'ALL' | 'OK' | 'ISSUE';

export function ParserWorkbenchView({
  model,
  allModels,
  rawPayload,
  encoding,
  onChangePayload,
  onChangeEncoding,
  onGenerateSample,
}: ParserWorkbenchViewProps) {
  const [stripNewlines, setStripNewlines] = useState(true);
  const [activeFieldUid, setActiveFieldUid] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const summary = useMemo(
    () =>
      parseFlatTelegram(rawPayload, model, allModels, encoding, {
        stripNewlines,
      }),
    [rawPayload, model, allModels, encoding, stripNewlines]
  );

  const activeField: ParsedFieldResult | null = useMemo(
    () => summary.results.find((r) => r.uid === activeFieldUid) ?? null,
    [summary.results, activeFieldUid]
  );

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.results.filter((r) => {
      if (statusFilter === 'OK' && r.status !== 'OK') return false;
      if (statusFilter === 'ISSUE' && r.status === 'OK') return false;
      if (!q) return true;
      return (
        r.fieldDef.fieldId.toLowerCase().includes(q) ||
        r.fieldDef.label.toLowerCase().includes(q) ||
        r.trimmedValue.toLowerCase().includes(q)
      );
    });
  }, [summary.results, statusFilter, searchQuery]);

  const handleCopyPayload = () => {
    navigator.clipboard?.writeText(rawPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
      {/* Raw Input & Controls Panel */}
      <section className="bg-[#0F172A] border border-[#293548] rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-white">{model.name}</h1>
            <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
              {model.code} · {model.category}
              {model.linkedHeaderId ? ' · 공통헤더 자동 결합' : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={encoding}
              onChange={(e) => onChangeEncoding(e.target.value as EncodingType)}
              className="bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#38BDF8]"
            >
              <option value="euc-kr">EUC-KR (CP949)</option>
              <option value="utf-8">UTF-8</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#162032] border border-[#293548] text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={stripNewlines}
                onChange={(e) => setStripNewlines(e.target.checked)}
                className="accent-[#38BDF8]"
              />
              <span>개행 제거</span>
            </label>

            <button
              type="button"
              onClick={onGenerateSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-[#162032] border border-[#293548] text-[#38BDF8] hover:border-[#38BDF8] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>샘플 전문 생성</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPayload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-[#162032] border border-[#293548] text-[#CBD5E1] hover:text-white transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? '복사됨' : '전문 복사'}</span>
            </button>
          </div>
        </div>

        <textarea
          value={rawPayload}
          onChange={(e) => onChangePayload(e.target.value)}
          rows={4}
          spellCheck={false}
          placeholder="여기에 고정길이 Flat 전문 원문을 붙여넣거나 '샘플 전문 생성'을 클릭하세요."
          className="w-full bg-[#162032] border border-[#293548] rounded p-3 text-xs font-mono leading-relaxed text-[#E2E8F0] focus:outline-none focus:border-[#38BDF8]"
        />

        {/* Interactive Character-Byte Highlight Map */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
            <span>
              문자-필드 바이트 하이라이트 맵 (문자 또는 아래 테이블 행을 클릭·호버하면
              정확한 바이트 구간이 연동됩니다)
            </span>
            {activeField && (
              <span className="font-mono tabular-nums text-[#38BDF8]">
                {activeField.fieldDef.fieldId} ({activeField.fieldDef.label}) ·{' '}
                {activeField.byteStart}~{activeField.byteEnd}B (
                {activeField.expectedLength}B)
              </span>
            )}
          </div>

          <div className="bg-[#162032] border border-[#293548] rounded p-2.5 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap break-all max-h-28">
            {summary.charSpans.length === 0 ? (
              <span className="text-[#64748B]">입력된 전문 문자열이 없습니다.</span>
            ) : (
              summary.charSpans.map((span) => {
                const isActive =
                  activeFieldUid !== null && span.matchedUid === activeFieldUid;
                const isTrailing = !span.matchedUid;
                return (
                  <span
                    key={`${span.charIndex}-${span.byteStart}`}
                    onMouseEnter={() => {
                      if (span.matchedUid) setActiveFieldUid(span.matchedUid);
                    }}
                    onClick={() => {
                      if (span.matchedUid) setActiveFieldUid(span.matchedUid);
                    }}
                    title={`[${span.byteStart}~${span.byteEnd}B] (${span.byteLength}B)`}
                    className={`cursor-pointer rounded-[2px] transition-colors ${
                      isActive
                        ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                        : isTrailing
                        ? 'bg-[#F87171]/25 text-[#FCA5A5]'
                        : 'hover:bg-[#293548] text-[#E2E8F0]'
                    }`}
                  >
                    {span.char === ' ' ? '·' : span.char}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0F172A] border border-[#293548] rounded-md p-3.5">
          <div className="text-[11px] text-[#94A3B8]">수신 / 정의 바이트</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-white">
            {summary.totalActualBytes}B
            <span className="text-xs font-normal text-[#64748B]">
              {' '}
              / {summary.totalExpectedBytes}B
            </span>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-[#293548] rounded-md p-3.5">
          <div className="text-[11px] text-[#94A3B8]">정상 검증 필드</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#4ADE80]">
            {summary.okCount}개
            <span className="text-xs font-normal text-[#64748B]">
              {' '}
              / 총 {summary.results.length}개
            </span>
          </div>
        </div>

        <div className="bg-[#0F172A] border border-[#293548] rounded-md p-3.5">
          <div className="text-[11px] text-[#94A3B8]">오류 · 경고 필드</div>
          <div
            className={`mt-1 text-lg font-bold font-mono tabular-nums ${
              summary.errorCount + summary.warningCount > 0
                ? 'text-[#F87171]'
                : 'text-[#CBD5E1]'
            }`}
          >
            {summary.errorCount + summary.warningCount}건
          </div>
        </div>

        <div className="bg-[#0F172A] border border-[#293548] rounded-md p-3.5">
          <div className="text-[11px] text-[#94A3B8]">초과 · 잔여 바이트</div>
          <div
            className={`mt-1 text-lg font-bold font-mono tabular-nums ${
              summary.trailingBytes > 0 ? 'text-[#FBBF24]' : 'text-[#CBD5E1]'
            }`}
          >
            {summary.trailingBytes}B
          </div>
        </div>
      </div>

      {/* Structural / OCCURS Errors */}
      {summary.parseErrors.length > 0 && (
        <div className="bg-[#F87171]/10 border border-[#F87171]/40 rounded-md p-3 space-y-1 text-xs text-[#FCA5A5]">
          {summary.parseErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {/* Parsed Field Validation Grid */}
      <section className="bg-[#0F172A] border border-[#293548] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#293548] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-white">
            바이트 파싱 결과 ({filteredResults.length} / {summary.results.length})
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="필드 ID, 필드명 또는 값 검색"
              className="bg-[#162032] border border-[#293548] rounded px-2.5 py-1 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
            />

            <div className="flex items-center gap-1 bg-[#162032] p-0.5 rounded border border-[#293548]">
              {(
                [
                  ['ALL', '전체'],
                  ['OK', '정상'],
                  ['ISSUE', '오류·경고'],
                ] as [StatusFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    statusFilter === id
                      ? 'bg-[#0F172A] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
              <tr>
                <th className="py-2 px-3 text-right w-10">#</th>
                <th className="py-2 px-3 w-16">구분</th>
                <th className="py-2 px-3 w-44">필드 ID</th>
                <th className="py-2 px-3 w-36">필드명</th>
                <th className="py-2 px-3 text-right w-24">오프셋</th>
                <th className="py-2 px-3 text-right w-20">바이트</th>
                <th className="py-2 px-3 min-w-[160px]">Raw 값</th>
                <th className="py-2 px-3 min-w-[140px]">변환 값</th>
                <th className="py-2 px-3 w-36">상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filteredResults.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 text-center text-xs text-[#64748B]"
                  >
                    표시할 파싱 필드가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => {
                  const isActive = r.uid === activeFieldUid;
                  return (
                    <tr
                      key={r.uid}
                      onMouseEnter={() => setActiveFieldUid(r.uid)}
                      onClick={() => setActiveFieldUid(r.uid)}
                      className={`h-9 cursor-pointer transition-colors ${
                        isActive ? 'bg-[#162032]' : 'hover:bg-[#162032]/60'
                      }`}
                    >
                      <td className="px-3 text-right font-mono tabular-nums text-[#64748B]">
                        {r.seq}
                      </td>
                      <td className="px-3 font-mono text-[11px] text-[#94A3B8]">
                        {r.fieldDef.section}
                      </td>
                      <td className="px-3 font-mono text-white whitespace-nowrap">
                        <span style={{ paddingLeft: `${r.depth * 12}px` }}>
                          {r.depth > 0 ? '└ ' : ''}
                          {r.fieldDef.fieldId}
                        </span>
                        {r.iterationIndex !== undefined && (
                          <span className="ml-1 text-[11px] text-[#38BDF8]">
                            #{r.iterationIndex}
                          </span>
                        )}
                      </td>
                      <td className="px-3 text-[#CBD5E1] truncate max-w-[150px]">
                        {r.fieldDef.label}
                      </td>
                      <td className="px-3 text-right font-mono tabular-nums text-[#94A3B8]">
                        {r.byteStart}~{r.byteEnd}
                      </td>
                      <td className="px-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                        {r.actualByteLength}/{r.expectedLength}B
                      </td>
                      <td className="px-3 font-mono text-[#E2E8F0] whitespace-pre max-w-[220px] truncate">
                        {r.rawSlice.replace(/ /g, '·')}
                      </td>
                      <td className="px-3 font-mono text-[#38BDF8] truncate max-w-[160px]">
                        {r.formattedValue}
                      </td>
                      <td className="px-3 whitespace-nowrap">
                        {r.status === 'OK' ? (
                          <span className="inline-flex items-center gap-1 text-[#4ADE80]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>정상</span>
                          </span>
                        ) : r.status === 'TYPE_ERROR' ? (
                          <span className="inline-flex items-center gap-1 text-[#FBBF24]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{r.statusMessage}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#F87171]">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{r.statusMessage}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {summary.trailingBytes > 0 && (
          <div className="px-4 py-2.5 border-t border-[#293548] bg-[#FBBF24]/10 text-xs font-mono text-[#FDE68A]">
            정의된 길이를 초과한 잔여 데이터 ({summary.trailingBytes}B):{' '}
            {summary.trailingText}
          </div>
        )}
      </section>
    </div>
  );
}
