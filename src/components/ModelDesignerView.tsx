import {
  ArrowDown,
  ArrowUp,
  Download,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo } from 'react';
import type {
  EncodingType,
  FieldDataType,
  FieldDefinition,
  MessageModel,
  OccursMode,
  SectionType,
} from '../types/telegram.ts';
import { exportFieldsToCsv } from '../utils/excelLayoutCodec.ts';
import { downloadJson } from '../utils/lensStorage.ts';
import {
  computeStaticModelByteLength,
  resolveEffectiveFields,
} from '../utils/telegramParser.ts';

interface ModelDesignerViewProps {
  model: MessageModel;
  allModels: MessageModel[];
  onChangeModel: (updated: MessageModel) => void;
}

export function ModelDesignerView({
  model,
  allModels,
  onChangeModel,
}: ModelDesignerViewProps) {
  const commonHeaders = useMemo(
    () => allModels.filter((m) => m.isCommonHeader && m.id !== model.id),
    [allModels, model.id]
  );

  const effectiveFields = useMemo(
    () => resolveEffectiveFields(model, allModels),
    [model, allModels]
  );

  const byteSummary = useMemo(
    () => computeStaticModelByteLength(effectiveFields),
    [effectiveFields]
  );

  const updateMeta = <K extends keyof MessageModel>(
    key: K,
    value: MessageModel[K]
  ) => {
    onChangeModel({
      ...model,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const addField = () => {
    const newField: FieldDefinition = {
      id: `fld_${Date.now()}`,
      section: model.isCommonHeader ? 'HEADER' : 'BODY',
      fieldId: `FIELD_${model.fields.length + 1}`,
      label: `신규 필드 ${model.fields.length + 1}`,
      type: 'CHAR',
      length: 10,
      occursMode: 'NONE',
      description: '',
    };
    updateMeta('fields', [...model.fields, newField]);
  };

  const addOccursGroup = () => {
    const now = Date.now();
    const start: FieldDefinition = {
      id: `grp_s_${now}`,
      section: 'BODY',
      fieldId: `GROUP_${model.fields.length + 1}`,
      label: '반복부 시작',
      type: 'GROUP_START',
      length: 0,
      occursMode: 'FIXED',
      occursValue: '2',
      description: 'OCCURS 반복 구간',
    };
    const item: FieldDefinition = {
      id: `grp_item_${now}`,
      section: 'BODY',
      fieldId: `ITEM_CD`,
      label: '반복 항목',
      type: 'CHAR',
      length: 10,
      occursMode: 'NONE',
      description: '',
    };
    const end: FieldDefinition = {
      id: `grp_e_${now}`,
      section: 'BODY',
      fieldId: `GROUP_${model.fields.length + 1}_END`,
      label: '반복부 종료',
      type: 'GROUP_END',
      length: 0,
      occursMode: 'NONE',
      description: '',
    };
    updateMeta('fields', [...model.fields, start, item, end]);
  };

  const updateField = (id: string, patch: Partial<FieldDefinition>) => {
    updateMeta(
      'fields',
      model.fields.map((f) => (f.id === id ? { ...f, ...patch } : f))
    );
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= model.fields.length) return;
    const copy = [...model.fields];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    updateMeta('fields', copy);
  };

  const removeField = (id: string) => {
    updateMeta(
      'fields',
      model.fields.filter((f) => f.id !== id)
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
      {/* Model Metadata Section */}
      <section className="bg-[#0F172A] border border-[#293548] rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              전문 레이아웃 메타데이터 · 공통헤더 결합
            </h2>
            <p className="text-xs font-mono tabular-nums text-[#94A3B8] mt-0.5">
              유효 총 길이 {byteSummary.fixedBytes}B
              {byteSummary.hasDynamicOccurs ? ' + 가변 반복부' : ''} · 유효 필드{' '}
              {effectiveFields.length}개
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportFieldsToCsv(
                  effectiveFields,
                  `${model.code || 'layout'}.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-[#162032] border border-[#293548] text-[#CBD5E1] hover:text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>엑셀 CSV 내보내기</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadJson(`${model.code || 'model'}.json`, [model])
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-[#162032] border border-[#293548] text-[#38BDF8] hover:border-[#38BDF8]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON 모델 내보내기</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              모델명
            </label>
            <input
              type="text"
              value={model.name}
              onChange={(e) => updateMeta('name', e.target.value)}
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              거래코드
            </label>
            <input
              type="text"
              value={model.code}
              onChange={(e) => updateMeta('code', e.target.value)}
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              카테고리
            </label>
            <select
              value={model.category}
              onChange={(e) =>
                updateMeta(
                  'category',
                  e.target.value as 'MCA' | 'FEP' | 'COMMON'
                )
              }
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white"
            >
              <option value="MCA">MCA</option>
              <option value="FEP">FEP</option>
              <option value="COMMON">COMMON</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              기본 인코딩
            </label>
            <select
              value={model.defaultEncoding}
              onChange={(e) =>
                updateMeta('defaultEncoding', e.target.value as EncodingType)
              }
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white"
            >
              <option value="euc-kr">EUC-KR (CP949)</option>
              <option value="utf-8">UTF-8</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(model.isCommonHeader)}
                onChange={(e) =>
                  updateMeta('isCommonHeader', e.target.checked)
                }
                className="accent-[#38BDF8]"
              />
              <span>공통헤더로 지정</span>
            </label>
          </div>
        </div>

        {!model.isCommonHeader && (
          <div className="max-w-md">
            <label className="block text-[11px] text-[#94A3B8] mb-1">
              선행 공통헤더 모델 결합
            </label>
            <select
              value={model.linkedHeaderId || ''}
              onChange={(e) =>
                updateMeta('linkedHeaderId', e.target.value || undefined)
              }
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white"
            >
              <option value="">결합 안 함 (단일 레이아웃)</option>
              {commonHeaders.map((hdr) => (
                <option key={hdr.id} value={hdr.id}>
                  {hdr.name} ({hdr.code})
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Editable Field Schema Grid */}
      <section className="bg-[#0F172A] border border-[#293548] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#293548] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">
            고유 필드 정의 ({model.fields.length})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addField}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-[#38BDF8] text-[#0B1120] hover:bg-[#7DD3FC]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>필드 추가</span>
            </button>
            <button
              type="button"
              onClick={addOccursGroup}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-[#162032] border border-[#293548] text-[#38BDF8] hover:border-[#38BDF8]"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>OCCURS 반복부 블록</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
              <tr>
                <th className="py-2 px-2.5 w-14 text-center">순서</th>
                <th className="py-2 px-2.5 w-24">구분</th>
                <th className="py-2 px-2.5 w-36">필드 ID</th>
                <th className="py-2 px-2.5 w-36">필드명</th>
                <th className="py-2 px-2.5 w-32">타입</th>
                <th className="py-2 px-2.5 w-20 text-right">길이(B)</th>
                <th className="py-2 px-2.5 w-20 text-right">소수점</th>
                <th className="py-2 px-2.5 w-28">반복(OCCURS)</th>
                <th className="py-2 px-2.5 w-28">반복값/참조</th>
                <th className="py-2 px-2.5 min-w-[140px]">설명</th>
                <th className="py-2 px-2.5 w-12 text-center">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {model.fields.map((f, idx) => {
                const isGroup =
                  f.type === 'GROUP_START' || f.type === 'GROUP_END';
                return (
                  <tr
                    key={f.id}
                    className={`h-10 ${
                      isGroup ? 'bg-[#162032]/70' : 'hover:bg-[#162032]/40'
                    }`}
                  >
                    <td className="px-2 text-center">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveField(idx, -1)}
                          disabled={idx === 0}
                          className="p-0.5 text-[#64748B] hover:text-white disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(idx, 1)}
                          disabled={idx === model.fields.length - 1}
                          className="p-0.5 text-[#64748B] hover:text-white disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    <td className="px-2">
                      <select
                        value={f.section}
                        onChange={(e) =>
                          updateField(f.id, {
                            section: e.target.value as SectionType,
                          })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-1.5 py-1 text-[11px] font-mono text-white"
                      >
                        <option value="HEADER">HEADER</option>
                        <option value="BODY">BODY</option>
                      </select>
                    </td>

                    <td className="px-2">
                      <input
                        type="text"
                        value={f.fieldId}
                        onChange={(e) =>
                          updateField(f.id, { fieldId: e.target.value })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs font-mono text-white"
                      />
                    </td>

                    <td className="px-2">
                      <input
                        type="text"
                        value={f.label}
                        onChange={(e) =>
                          updateField(f.id, { label: e.target.value })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs text-[#E2E8F0]"
                      />
                    </td>

                    <td className="px-2">
                      <select
                        value={f.type}
                        onChange={(e) => {
                          const nextType = e.target.value as FieldDataType;
                          updateField(f.id, {
                            type: nextType,
                            length:
                              nextType === 'GROUP_START' ||
                              nextType === 'GROUP_END'
                                ? 0
                                : Math.max(1, f.length || 10),
                          });
                        }}
                        className="w-full bg-[#162032] border border-[#293548] rounded px-1.5 py-1 text-xs font-mono text-[#38BDF8]"
                      >
                        <option value="CHAR">CHAR</option>
                        <option value="NUM">NUM</option>
                        <option value="GROUP_START">GROUP_START</option>
                        <option value="GROUP_END">GROUP_END</option>
                      </select>
                    </td>

                    <td className="px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={isGroup}
                        value={f.length}
                        onChange={(e) =>
                          updateField(f.id, {
                            length: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs text-right font-mono tabular-nums text-white disabled:opacity-40"
                      />
                    </td>

                    <td className="px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={f.type !== 'NUM'}
                        value={f.decimal ?? ''}
                        onChange={(e) =>
                          updateField(f.id, {
                            decimal: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                          })
                        }
                        placeholder="-"
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs text-right font-mono tabular-nums text-white disabled:opacity-30"
                      />
                    </td>

                    <td className="px-2">
                      <select
                        disabled={f.type !== 'GROUP_START'}
                        value={f.occursMode}
                        onChange={(e) =>
                          updateField(f.id, {
                            occursMode: e.target.value as OccursMode,
                          })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-1.5 py-1 text-[11px] font-mono text-white disabled:opacity-30"
                      >
                        <option value="NONE">NONE</option>
                        <option value="FIXED">FIXED</option>
                        <option value="REF_FIELD">REF_FIELD</option>
                      </select>
                    </td>

                    <td className="px-2">
                      <input
                        type="text"
                        disabled={f.type !== 'GROUP_START'}
                        value={f.occursValue ?? ''}
                        onChange={(e) =>
                          updateField(f.id, { occursValue: e.target.value })
                        }
                        placeholder={
                          f.occursMode === 'REF_FIELD' ? '참조필드ID' : ''
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs font-mono text-white disabled:opacity-30"
                      />
                    </td>

                    <td className="px-2">
                      <input
                        type="text"
                        value={f.description ?? ''}
                        onChange={(e) =>
                          updateField(f.id, { description: e.target.value })
                        }
                        className="w-full bg-[#162032] border border-[#293548] rounded px-2 py-1 text-xs text-[#94A3B8]"
                      />
                    </td>

                    <td className="px-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeField(f.id)}
                        className="p-1 text-[#64748B] hover:text-[#F87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
