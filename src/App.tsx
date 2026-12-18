import { useCallback, useEffect, useMemo, useState } from 'react';
import { HexInspectorView } from './components/HexInspectorView.tsx';
import { LensTopBar, type LensTab } from './components/LensTopBar.tsx';
import { ModelDesignerView } from './components/ModelDesignerView.tsx';
import { ModelSidebar } from './components/ModelSidebar.tsx';
import { ParserWorkbenchView } from './components/ParserWorkbenchView.tsx';
import { SpreadsheetImportView } from './components/SpreadsheetImportView.tsx';
import { SAMPLE_MODELS } from './data/sampleModels.ts';
import type {
  EncodingType,
  FieldDefinition,
  MessageModel,
} from './types/telegram.ts';
import {
  downloadJson,
  loadEncodingMap,
  loadLensModels,
  loadPayloadMap,
  saveEncodingMap,
  saveLensModels,
  savePayloadMap,
} from './utils/lensStorage.ts';
import { buildSamplePayloadFromModel } from './utils/samplePayloadGenerator.ts';

export function App() {
  const [activeTab, setActiveTab] = useState<LensTab>('parser');
  const [models, setModels] = useState<MessageModel[]>(() => loadLensModels());
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => loadLensModels()[0]?.id ?? SAMPLE_MODELS[0].id
  );
  const [payloadMap, setPayloadMap] = useState<Record<string, string>>(() =>
    loadPayloadMap()
  );
  const [encodingMap, setEncodingMap] = useState<Record<string, EncodingType>>(
    () => loadEncodingMap()
  );

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? models[0],
    [models, selectedModelId]
  );

  const currentPayload = useMemo(() => {
    if (!selectedModel) return '';
    return payloadMap[selectedModel.id] ?? selectedModel.samplePayload ?? '';
  }, [payloadMap, selectedModel]);

  const currentEncoding: EncodingType = useMemo(() => {
    if (!selectedModel) return 'euc-kr';
    return (
      encodingMap[selectedModel.id] ?? selectedModel.defaultEncoding ?? 'euc-kr'
    );
  }, [encodingMap, selectedModel]);

  useEffect(() => {
    saveLensModels(models);
  }, [models]);

  useEffect(() => {
    savePayloadMap(payloadMap);
  }, [payloadMap]);

  useEffect(() => {
    saveEncodingMap(encodingMap);
  }, [encodingMap]);

  const handleCreateModel = () => {
    const now = Date.now();
    const newModel: MessageModel = {
      id: `mdl_custom_${now}`,
      name: `신규 전문 레이아웃 ${models.length + 1}`,
      code: `CUSTOM_${models.length + 1}`,
      category: 'MCA',
      isCommonHeader: false,
      linkedHeaderId: 'hdr_mca_std',
      defaultEncoding: 'euc-kr',
      updatedAt: new Date().toISOString(),
      fields: [
        {
          id: `fld_${now}_1`,
          section: 'BODY',
          fieldId: 'CUST_NO',
          label: '고객번호',
          type: 'CHAR',
          length: 12,
          occursMode: 'NONE',
          description: '고객 식별번호',
        },
        {
          id: `fld_${now}_2`,
          section: 'BODY',
          fieldId: 'TX_AMT',
          label: '거래금액',
          type: 'NUM',
          length: 12,
          occursMode: 'NONE',
          description: '거래 금액',
        },
      ],
    };
    setModels((prev) => [newModel, ...prev]);
    setSelectedModelId(newModel.id);
    setActiveTab('designer');
  };

  const handleDuplicateModel = (id: string) => {
    const target = models.find((m) => m.id === id);
    if (!target) return;
    const copy: MessageModel = {
      ...structuredClone(target),
      id: `${target.id}_copy_${Date.now()}`,
      name: `${target.name} (복사본)`,
      updatedAt: new Date().toISOString(),
    };
    setModels((prev) => [copy, ...prev]);
    setSelectedModelId(copy.id);
  };

  const handleDeleteModel = (id: string) => {
    setModels((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (selectedModelId === id && next[0]) {
        setSelectedModelId(next[0].id);
      }
      return next;
    });
  };

  const handleUpdateModel = useCallback((updated: MessageModel) => {
    setModels((prev) =>
      prev.map((m) => (m.id === updated.id ? updated : m))
    );
  }, []);

  const handleImportJsonModels = (incoming: MessageModel[]) => {
    setModels((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      for (const item of incoming) {
        map.set(item.id, item);
      }
      return Array.from(map.values());
    });
    if (incoming[0]) {
      setSelectedModelId(incoming[0].id);
    }
  };

  const handleResetDefaults = () => {
    const fresh = structuredClone(SAMPLE_MODELS);
    setModels(fresh);
    setSelectedModelId(fresh[0].id);
    const nextPayloads: Record<string, string> = {};
    for (const m of fresh) {
      if (m.samplePayload) nextPayloads[m.id] = m.samplePayload;
    }
    setPayloadMap(nextPayloads);
    setEncodingMap({});
  };

  const handleGenerateSample = () => {
    if (!selectedModel) return;
    const generated = buildSamplePayloadFromModel(
      selectedModel,
      models,
      currentEncoding
    );
    setPayloadMap((prev) => ({ ...prev, [selectedModel.id]: generated }));
  };

  const handleApplySpreadsheetFields = (
    incoming: FieldDefinition[],
    mode: 'replace' | 'append'
  ) => {
    if (!selectedModel) return;
    const nextFields =
      mode === 'replace' ? incoming : [...selectedModel.fields, ...incoming];
    handleUpdateModel({
      ...selectedModel,
      fields: nextFields,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B1120] text-[#E2E8F0]">
      <LensTopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onCreateModel={handleCreateModel}
      />

      <div className="flex-1 min-h-0 flex">
        <ModelSidebar
          models={models}
          selectedId={selectedModel?.id ?? ''}
          onSelect={setSelectedModelId}
          onDuplicate={handleDuplicateModel}
          onDelete={handleDeleteModel}
          onExportJsonBundle={() =>
            downloadJson('telegram-lens-models.json', models)
          }
          onImportJsonBundle={handleImportJsonModels}
          onResetDefaults={handleResetDefaults}
        />

        {activeTab === 'parser' && selectedModel && (
          <ParserWorkbenchView
            model={selectedModel}
            allModels={models}
            rawPayload={currentPayload}
            encoding={currentEncoding}
            onChangePayload={(val) =>
              setPayloadMap((prev) => ({ ...prev, [selectedModel.id]: val }))
            }
            onChangeEncoding={(enc) =>
              setEncodingMap((prev) => ({ ...prev, [selectedModel.id]: enc }))
            }
            onGenerateSample={handleGenerateSample}
          />
        )}

        {activeTab === 'designer' && selectedModel && (
          <ModelDesignerView
            model={selectedModel}
            allModels={models}
            onChangeModel={handleUpdateModel}
          />
        )}

        {activeTab === 'hex' && selectedModel && (
          <HexInspectorView
            model={selectedModel}
            allModels={models}
            rawPayload={currentPayload}
            encoding={currentEncoding}
          />
        )}

        {activeTab === 'import' && selectedModel && (
          <SpreadsheetImportView
            model={selectedModel}
            onApplyFields={handleApplySpreadsheetFields}
            onImportJsonModels={handleImportJsonModels}
          />
        )}
      </div>
    </div>
  );
}

export default App;
