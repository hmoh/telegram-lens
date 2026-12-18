import { Copy, Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { MessageModel } from '../types/telegram.ts';
import {
  computeStaticModelByteLength,
  resolveEffectiveFields,
} from '../utils/telegramParser.ts';

interface ModelSidebarProps {
  models: MessageModel[];
  selectedId: string;
  onSelect: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onExportJsonBundle: () => void;
  onImportJsonBundle: (incoming: MessageModel[]) => void;
  onResetDefaults: () => void;
}

type CategoryFilter = 'ALL' | 'MCA' | 'FEP' | 'COMMON';

export function ModelSidebar({
  models,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
  onExportJsonBundle,
  onImportJsonBundle,
  onResetDefaults,
}: ModelSidebarProps) {
  const [filter, setFilter] = useState<CategoryFilter>('ALL');
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      if (filter !== 'ALL' && m.category !== filter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q)
      );
    });
  }, [models, filter, query]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
        onImportJsonBundle(valid);
      }
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  return (
    <aside className="w-72 shrink-0 border-r border-[#293548] bg-[#0F172A] flex flex-col min-h-0">
      <div className="px-4 py-3 border-b border-[#293548] flex items-center justify-between">
        <span className="text-xs font-semibold text-[#94A3B8]">
          전문 모델 ({models.length})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="JSON 모델 가져오기"
            className="p-1 rounded text-[#94A3B8] hover:text-white hover:bg-[#162032] transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onExportJsonBundle}
            title="전체 모델 JSON 내보내기"
            className="p-1 rounded text-[#94A3B8] hover:text-white hover:bg-[#162032] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            title="기본 샘플 모델 복원"
            className="p-1 rounded text-[#94A3B8] hover:text-white hover:bg-[#162032] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleUpload}
            className="hidden"
          />
        </div>
      </div>

      {/* Interactive Filter Tabs & Search */}
      <div className="p-3 border-b border-[#293548] space-y-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="모델명 또는 거래코드 검색"
          className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
        />
        <div className="grid grid-cols-4 gap-1 bg-[#162032] p-0.5 rounded border border-[#293548]">
          {(['ALL', 'MCA', 'FEP', 'COMMON'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                filter === cat
                  ? 'bg-[#0F172A] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {cat === 'ALL' ? '전체' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredModels.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B]">
            일치하는 전문 모델이 없습니다.
          </div>
        ) : (
          filteredModels.map((model) => {
            const isSelected = model.id === selectedId;
            const effective = resolveEffectiveFields(model, models);
            const byteInfo = computeStaticModelByteLength(effective);

            return (
              <div
                key={model.id}
                onClick={() => onSelect(model.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(model.id);
                  }
                }}
                className={`group rounded-md px-3 py-2.5 cursor-pointer border transition-colors ${
                  isSelected
                    ? 'bg-[#162032] border-[#38BDF8]/60'
                    : 'bg-transparent border-transparent hover:bg-[#162032]/60 hover:border-[#293548]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div
                    className={`text-xs font-medium leading-snug line-clamp-2 ${
                      isSelected ? 'text-white' : 'text-[#CBD5E1]'
                    }`}
                  >
                    {model.name}
                  </div>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicate(model.id);
                      }}
                      title="모델 복제"
                      className="p-0.5 text-[#64748B] hover:text-[#38BDF8]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {models.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(model.id);
                        }}
                        title="모델 삭제"
                        className="p-0.5 text-[#64748B] hover:text-[#F87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Unboxed metadata with subtle separator */}
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#94A3B8]">
                  <span className="text-[#38BDF8] font-semibold">
                    {model.category}
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span className="truncate">{model.code}</span>
                </div>

                <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
                  {byteInfo.fixedBytes}B{byteInfo.hasDynamicOccurs ? '+' : ''} ·{' '}
                  {effective.length} 필드
                  {model.linkedHeaderId ? ' · 공통부 결합' : ''}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
