import { CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { FieldDefinition, MessageModel } from '../types/telegram.ts';
import { parseSpreadsheetTextToFields } from '../utils/excelLayoutCodec.ts';

interface SpreadsheetImportViewProps {
  model: MessageModel;
  onApplyFields: (fields: FieldDefinition[], mode: 'replace' | 'append') => void;
  onImportJsonModels: (incoming: MessageModel[]) => void;
}

const SAMPLE_TSV = `BODY\tOUT_ACNO\t출금계좌번호\tCHAR\t16\t\tNONE\t\t당행 출금계좌
BODY\tIN_BANK_CD\t입금은행코드\tCHAR\t3\t\tNONE\t\t은행 3자리 코드
BODY\tTR_AMT\t이체금액\tNUM\t13\t\tNONE\t\t원 단위 금액
BODY\tRCV_NM\t수취인성명\tCHAR\t14\t\tNONE\t\tEUC-KR 2B 한글`;

export function SpreadsheetImportView({
  model,
  onApplyFields,
  onImportJsonModels,
}: SpreadsheetImportViewProps) {
  const [rawText, setRawText] = useState(SAMPLE_TSV);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const csvFileRef = useRef<HTMLInputElement | null>(null);
  const jsonFileRef = useRef<HTMLInputElement | null>(null);

  const previewFields = useMemo(
    () => parseSpreadsheetTextToFields(rawText),
    [rawText]
  );

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setStatusMessage(`${file.name} 파일에서 레이아웃 행을 불러왔습니다.`);
    e.target.value = '';
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const valid = arr.filter(
        (m): m is MessageModel =>
          m && typeof m.id === 'string' && Array.isArray(m.fields)
      );
      if (valid.length > 0) {
        onImportJsonModels(valid);
        setStatusMessage(`${valid.length}개의 JSON 전문 모델을 가져왔습니다.`);
      }
    } catch {
      setStatusMessage('유효한 JSON 모델 파일이 아닙니다.');
    } finally {
      e.target.value = '';
    }
  };

  const applyToCurrent = (mode: 'replace' | 'append') => {
    if (previewFields.length === 0) return;
    onApplyFields(previewFields, mode);
    setStatusMessage(
      `${model.name} 모델에 ${previewFields.length}개 필드를 ${
        mode === 'replace' ? '교체 반영' : '추가 반영'
      }했습니다.`
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
      <section className="bg-[#0F172A] border border-[#293548] rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              엑셀(TSV) · CSV · JSON 레이아웃 가져오기
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              엑셀 정의서에서 범위를 복사(Ctrl+C)해 붙여넣거나 CSV / JSON 파일을
              선택해 현재 모델({model.name})에 즉시 반영할 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => csvFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-[#162032] border border-[#293548] text-[#CBD5E1] hover:text-white"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV 파일 열기</span>
            </button>
            <button
              type="button"
              onClick={() => jsonFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-[#162032] border border-[#293548] text-[#38BDF8] hover:border-[#38BDF8]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>JSON 모델 가져오기</span>
            </button>
            <input
              ref={csvFileRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <input
              ref={jsonFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonUpload}
              className="hidden"
            />
          </div>
        </div>

        {statusMessage && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-[#4ADE80]/10 border border-[#4ADE80]/40 text-xs text-[#4ADE80]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={7}
          spellCheck={false}
          placeholder="예: BODY[TAB]FIELD_ID[TAB]필드명[TAB]CHAR[TAB]16"
          className="w-full bg-[#162032] border border-[#293548] rounded p-3 text-xs font-mono leading-relaxed text-[#E2E8F0] focus:outline-none focus:border-[#38BDF8]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-[#94A3B8]">
            인식된 필드: <span className="text-[#38BDF8]">{previewFields.length}개</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={previewFields.length === 0}
              onClick={() => applyToCurrent('append')}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#162032] border border-[#293548] text-[#CBD5E1] hover:text-white disabled:opacity-40"
            >
              현재 모델 뒤에 추가
            </button>
            <button
              type="button"
              disabled={previewFields.length === 0}
              onClick={() => applyToCurrent('replace')}
              className="px-3.5 py-1.5 rounded text-xs font-semibold bg-[#38BDF8] text-[#0B1120] hover:bg-[#7DD3FC] disabled:opacity-40"
            >
              현재 모델 필드 교체
            </button>
          </div>
        </div>
      </section>

      {/* Parsed Preview Table */}
      <section className="bg-[#0F172A] border border-[#293548] rounded-md overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#293548] text-xs font-semibold text-white">
          가져오기 미리보기 ({previewFields.length} 필드)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
              <tr>
                <th className="py-2 px-3">구분</th>
                <th className="py-2 px-3">필드 ID</th>
                <th className="py-2 px-3">필드명</th>
                <th className="py-2 px-3">타입</th>
                <th className="py-2 px-3 text-right">길이(B)</th>
                <th className="py-2 px-3">설명</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {previewFields.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-[#64748B]"
                  >
                    인식 가능한 열 형식(TSV/CSV)을 붙여넣으세요.
                  </td>
                </tr>
              ) : (
                previewFields.map((f) => (
                  <tr key={f.id} className="h-9">
                    <td className="px-3 font-mono text-[#94A3B8]">{f.section}</td>
                    <td className="px-3 font-mono text-white">{f.fieldId}</td>
                    <td className="px-3 text-[#CBD5E1]">{f.label}</td>
                    <td className="px-3 font-mono text-[#38BDF8]">{f.type}</td>
                    <td className="px-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                      {f.length}
                    </td>
                    <td className="px-3 text-[#94A3B8]">{f.description || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
