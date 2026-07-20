import { pipeline, type ZeroShotClassificationPipeline } from '@huggingface/transformers';
import {
  CLASSIFIER_MODEL,
  CLASSIFICATION_LABELS,
  LABEL_TO_SLOT,
} from './models';
import type { FieldMeta, ProfileSlot } from '../messaging/types';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let classifierPipeline: ZeroShotClassificationPipeline | null = null;
let classifierLoading = false;
let selectedDevice: 'webgpu' | 'wasm' | null = null;

// ---------------------------------------------------------------------------
// Device detection
// ---------------------------------------------------------------------------

async function selectDevice(): Promise<'webgpu' | 'wasm'> {
  if (selectedDevice) return selectedDevice;

  if (typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      const adapter = await gpu?.requestAdapter();
      if (adapter) {
        selectedDevice = 'webgpu';
        console.log('AutoFeel Worker: using WebGPU');
        return 'webgpu';
      }
    } catch {
      // WebGPU not available
    }
  }

  selectedDevice = 'wasm';
  console.log('AutoFeel Worker: using WASM (CPU fallback)');
  return 'wasm';
}

// ---------------------------------------------------------------------------
// Classifier model lifecycle
// ---------------------------------------------------------------------------

async function loadClassifier(requestId: string): Promise<void> {
  if (classifierPipeline) {
    self.postMessage({
      type: 'MODEL_READY',
      requestId,
      modelType: 'classifier',
    });
    return;
  }

  if (classifierLoading) return;
  classifierLoading = true;

  try {
    self.postMessage({
      type: 'MODEL_PROGRESS',
      requestId,
      modelType: 'classifier',
      stage: 'downloading',
      progress: 0,
    });

    const device = await selectDevice();

    classifierPipeline = await pipeline(
      'zero-shot-classification',
      CLASSIFIER_MODEL.name,
      {
        device,
        progress_callback: (progress: { status: string; progress?: number }) => {
          if (progress.status === 'progress' && progress.progress != null) {
            self.postMessage({
              type: 'MODEL_PROGRESS',
              requestId,
              modelType: 'classifier',
              stage: 'downloading',
              progress: Math.round(progress.progress),
            });
          }
        },
      },
    ) as ZeroShotClassificationPipeline;

    self.postMessage({
      type: 'MODEL_PROGRESS',
      requestId,
      modelType: 'classifier',
      stage: 'ready',
      progress: 100,
    });

    self.postMessage({
      type: 'MODEL_READY',
      requestId,
      modelType: 'classifier',
    });
  } catch (err) {
    classifierPipeline = null;

    // Retry with WASM if WebGPU failed
    if (selectedDevice === 'webgpu') {
      console.warn('AutoFeel Worker: WebGPU failed, retrying with WASM', err);
      selectedDevice = 'wasm';
      classifierLoading = false;
      return loadClassifier(requestId);
    }

    self.postMessage({
      type: 'WORKER_ERROR',
      requestId,
      message: `Failed to load classifier: ${err instanceof Error ? err.message : String(err)}`,
    });
  } finally {
    classifierLoading = false;
  }
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

function buildClassifierInput(fieldMeta: FieldMeta): string {
  const parts: string[] = [];
  if (fieldMeta.label) parts.push(`label: ${fieldMeta.label}`);
  if (fieldMeta.placeholder) parts.push(`placeholder: ${fieldMeta.placeholder}`);
  if (fieldMeta.name) parts.push(`name: ${fieldMeta.name}`);
  if (fieldMeta.autocomplete) parts.push(`autocomplete: ${fieldMeta.autocomplete}`);
  if (fieldMeta.inputType) parts.push(`type: ${fieldMeta.inputType}`);
  if (fieldMeta.ariaLabel) parts.push(`aria-label: ${fieldMeta.ariaLabel}`);
  if (fieldMeta.nearestHeading) parts.push(`heading: ${fieldMeta.nearestHeading}`);

  // Cap input length
  const text = parts.join(', ');
  return text.slice(0, CLASSIFIER_MODEL.maxInputTokens * 4); // rough char estimate
}

async function classifyField(
  requestId: string,
  fieldMeta: FieldMeta,
): Promise<void> {
  try {
    if (!classifierPipeline) {
      await loadClassifier(requestId);
    }

    if (!classifierPipeline) {
      self.postMessage({
        type: 'WORKER_ERROR',
        requestId,
        message: 'Classifier model not available',
      });
      return;
    }

    const input = buildClassifierInput(fieldMeta);
    const labels = [...CLASSIFICATION_LABELS];

    const result = await classifierPipeline(input, labels, {
      multi_label: false,
    });

    // result shape: { sequence, labels, scores }
    const output = result as { labels: string[]; scores: number[] };
    const topLabel = output.labels[0];
    const topScore = output.scores[0];

    if (!topLabel || topScore == null) {
      self.postMessage({
        type: 'CLASSIFICATION_RESULT',
        requestId,
        slot: 'unknown',
        confidence: 0,
      });
      return;
    }

    const slot = (LABEL_TO_SLOT[topLabel] ?? 'unknown') as ProfileSlot;

    self.postMessage({
      type: 'CLASSIFICATION_RESULT',
      requestId,
      slot,
      confidence: topScore,
    });
  } catch (err) {
    self.postMessage({
      type: 'WORKER_ERROR',
      requestId,
      message: `Classification failed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Unload
// ---------------------------------------------------------------------------

function unloadModels(requestId: string): void {
  classifierPipeline = null;
  // Generator would be unloaded here too when implemented
  self.postMessage({ type: 'MODEL_UNLOADED', requestId });
}

// ---------------------------------------------------------------------------
// Message handler
// ---------------------------------------------------------------------------

self.onmessage = (event: MessageEvent) => {
  const msg = event.data;
  if (!msg || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'LOAD_MODEL': {
      if (msg.modelType === 'classifier') {
        loadClassifier(msg.requestId);
      } else if (msg.modelType === 'generator') {
        // Generator loading — placeholder for Feature 11
        self.postMessage({
          type: 'WORKER_ERROR',
          requestId: msg.requestId,
          message: 'Generator model not yet implemented',
        });
      }
      break;
    }

    case 'CLASSIFY_FIELD': {
      classifyField(msg.requestId, msg.fieldMeta);
      break;
    }

    case 'GENERATE_REPLIES': {
      // Placeholder for Feature 11
      self.postMessage({
        type: 'WORKER_ERROR',
        requestId: msg.requestId,
        message: 'Reply generation not yet implemented',
      });
      break;
    }

    case 'GENERATE_COMPLETION': {
      // Placeholder for Feature 12
      self.postMessage({
        type: 'WORKER_ERROR',
        requestId: msg.requestId,
        message: 'Completion generation not yet implemented',
      });
      break;
    }

    case 'UNLOAD_MODEL': {
      unloadModels(msg.requestId);
      break;
    }

    default:
      console.warn('AutoFeel Worker: unknown message type', msg.type);
  }
};

console.log('AutoFeel inference worker initialized');
