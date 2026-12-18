import { Plus } from 'lucide-react';

export type LensTab = 'parser' | 'designer' | 'hex' | 'import';

interface LensTopBarProps {
  activeTab: LensTab;
  onSelectTab: (tab: LensTab) => void;
  onCreateModel: () => void;
}

const NAV_ITEMS: { id: LensTab; label: string }[] = [
  { id: 'parser', label: '전문 파서' },
  { id: 'designer', label: '레이아웃 설계' },
  { id: 'hex', label: 'HEX 인스펙터' },
  { id: 'import', label: '엑셀 · JSON 가져오기' },
];

export function LensTopBar({
  activeTab,
  onSelectTab,
  onCreateModel,
}: LensTopBarProps) {
  return (
    <header className="h-14 shrink-0 border-b border-[#293548] bg-[#0F172A] px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single text element wordmark */}
      <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
        TelegramLens
      </span>

      {/* Zone 2: 4 clean single-line navigation links */}
      <nav className="flex items-center gap-6" aria-label="주요 기능 탭">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                isActive
                  ? 'text-[#38BDF8] border-[#38BDF8]'
                  : 'text-[#94A3B8] border-transparent hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action button */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onCreateModel}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold bg-[#38BDF8] text-[#0B1120] hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>새 전문 모델</span>
        </button>
      </div>
    </header>
  );
}
