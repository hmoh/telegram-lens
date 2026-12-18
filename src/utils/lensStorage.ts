import { SAMPLE_MODELS } from '../data/sampleModels.ts';
import type { EncodingType, MessageModel } from '../types/telegram.ts';

const MODELS_KEY = 'telegram_lens_models_v1';
const PAYLOADS_KEY = 'telegram_lens_payloads_v1';
const ENCODING_MAP_KEY = 'telegram_lens_encodings_v1';

export function loadLensModels(): MessageModel[] {
  try {
    const raw = localStorage.getItem(MODELS_KEY);
    if (!raw) return structuredClone(SAMPLE_MODELS);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as MessageModel[];
    }
  } catch {
    // ignore corrupted storage
  }
  return structuredClone(SAMPLE_MODELS);
}

export function saveLensModels(models: MessageModel[]): void {
  try {
    localStorage.setItem(MODELS_KEY, JSON.stringify(models));
  } catch {
    // ignore quota error
  }
}

export function loadPayloadMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PAYLOADS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, string>;
      }
    }
  } catch {
    // ignore
  }
  const initial: Record<string, string> = {};
  for (const m of SAMPLE_MODELS) {
    if (m.samplePayload) initial[m.id] = m.samplePayload;
  }
  return initial;
}

export function savePayloadMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(PAYLOADS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadEncodingMap(): Record<string, EncodingType> {
  try {
    const raw = localStorage.getItem(ENCODING_MAP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, EncodingType>;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveEncodingMap(map: Record<string, EncodingType>): void {
  try {
    localStorage.setItem(ENCODING_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
