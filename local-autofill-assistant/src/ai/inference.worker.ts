import { pipeline, type ZeroShotClassificationPipeline } from '@huggingface/transformers';
import {
  CLASSIFIER_MODEL,
  GENERATOR_MODEL,
  CLASSIFICATION_LABELS,
  LABEL_TO_SLOT,
} from './models';
import type { FieldMeta, ProfileSlot } from '../messaging/types';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let classifierPipeline: ZeroShotClassificationPipeline | null = null;
let classifierLoading = false;
let generatorEngine: WebLLMEngine | null = null;
let generatorLoading = false;
let selectedDevice: 'webgpu' | 'wasm' | null = null;

// WebLLM engine type (loaded dynamically)
interface WebLLMEngine {
  chat: {
    completions: {
      create(params: {
        messages: Array<{ role: string; content: string }>;
        max_tokens: number;
        temperature: number;
      }): Promise<{ choices: Array<{ message: { content: string } }> }>;
    };
  };
  unload(): Promise<void>;
}

interface WebLLMModule {
  CreateMLCEngine(
    model: string,
    options: { initProgressCallback?: (progress: { text: string; progress: number }) => void },
  ): Promise<WebLLMEngine>;
}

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

async function unloadModels(requestId: string): Promise<void> {
  classifierPipeline = null;
  if (generatorEngine) {
    try { await generatorEngine.unload(); } catch { /* ignore */ }
    generatorEngine = null;
  }
  self.postMessage({ type: 'MODEL_UNLOADED', requestId });
}

// ---------------------------------------------------------------------------
// Generator model lifecycle (WebLLM)
// ---------------------------------------------------------------------------

async function loadGenerator(requestId: string): Promise<void> {
  if (generatorEngine) {
    self.postMessage({
      type: 'MODEL_READY',
      requestId,
      modelType: 'generator',
    });
    return;
  }

  if (generatorLoading) return;
  generatorLoading = true;

  try {
    self.postMessage({
      type: 'MODEL_PROGRESS',
      requestId,
      modelType: 'generator',
      stage: 'downloading',
      progress: 0,
    });

    // Dynamic import of @mlc-ai/web-llm
    const webllm = await import(/* @vite-ignore */ '@mlc-ai/web-llm') as unknown as WebLLMModule;

    generatorEngine = await webllm.CreateMLCEngine(GENERATOR_MODEL.name, {
      initProgressCallback: (progress: { text: string; progress: number }) => {
        self.postMessage({
          type: 'MODEL_PROGRESS',
          requestId,
          modelType: 'generator',
          stage: progress.progress < 1 ? 'downloading' : 'loading',
          progress: Math.round(progress.progress * 100),
        });
      },
    });

    self.postMessage({
      type: 'MODEL_PROGRESS',
      requestId,
      modelType: 'generator',
      stage: 'ready',
      progress: 100,
    });

    self.postMessage({
      type: 'MODEL_READY',
      requestId,
      modelType: 'generator',
    });
  } catch (err) {
    generatorEngine = null;
    self.postMessage({
      type: 'WORKER_ERROR',
      requestId,
      message: `Failed to load generator: ${err instanceof Error ? err.message : String(err)}`,
    });
  } finally {
    generatorLoading = false;
  }
}

// ---------------------------------------------------------------------------
// Reply Generation
// ---------------------------------------------------------------------------

async function generateReplies(
  requestId: string,
  selectedText: string,
  context: string,
): Promise<void> {
  try {
    if (!generatorEngine) {
      await loadGenerator(requestId);
    }

    if (!generatorEngine) {
      self.postMessage({
        type: 'WORKER_ERROR',
        requestId,
        message: 'Generator model not available',
      });
      return;
    }

    const prompt = `Write 3 short reply suggestions to the following message.
Tone: helpful, concise, natural.
Do not use hashtags or emojis.
Keep each reply under 2 sentences.

Context: ${context.slice(0, 200)}

Message:
"${selectedText.slice(0, 500)}"

Return ONLY a JSON array of 3 strings:
["reply1", "reply2", "reply3"]`;

    const response = await generatorEngine.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      max_tokens: GENERATOR_MODEL.replyMaxTokens,
      temperature: 0.7,
    });

    const rawText = response.choices[0]?.message.content ?? '';
    const replies = parseReplies(rawText);

    self.postMessage({
      type: 'GENERATION_RESULT',
      requestId,
      text: replies,
    });
  } catch (err) {
    self.postMessage({
      type: 'WORKER_ERROR',
      requestId,
      message: `Reply generation failed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Cursor Completion
// ---------------------------------------------------------------------------

async function generateCompletion(
  requestId: string,
  precedingText: string,
  context: string,
): Promise<void> {
  try {
    if (!generatorEngine) {
      await loadGenerator(requestId);
    }

    if (!generatorEngine) {
      self.postMessage({
        type: 'WORKER_ERROR',
        requestId,
        message: 'Generator model not available',
      });
      return;
    }

    const prompt = `Complete the following text naturally. Write only the completion, not the original text. Keep it under 1 sentence.

Context: ${context.slice(0, 200)}

Text so far:
"${precedingText.slice(-300)}"

Completion:`;

    const response = await generatorEngine.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      max_tokens: GENERATOR_MODEL.completionMaxTokens,
      temperature: 0.3,
    });

    const rawText = response.choices[0]?.message.content ?? '';
    // Strip any quotes wrapping the completion
    const cleaned = rawText.replace(/^["']|["']$/g, '').trim();

    self.postMessage({
      type: 'GENERATION_RESULT',
      requestId,
      text: cleaned,
    });
  } catch (err) {
    self.postMessage({
      type: 'WORKER_ERROR',
      requestId,
      message: `Completion generation failed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Parse reply JSON defensively
// ---------------------------------------------------------------------------

function parseReplies(raw: string): string[] {
  // Try parsing as JSON array
  try {
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start !== -1 && end > start) {
      const arr = JSON.parse(raw.slice(start, end + 1));
      if (Array.isArray(arr) && arr.length > 0) {
        return arr
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 3)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
      }
    }
  } catch { /* fall through */ }

  // Try splitting by numbered list patterns
  const numbered = raw.split(/\n\d+[.)]+\s/).filter((s) => s.trim().length > 0);
  if (numbered.length >= 2) {
    return numbered.slice(0, 3).map((s) => s.replace(/^["']|["']$/g, '').trim());
  }

  // Fallback: treat non-empty lines as replies
  const lines = raw.split('\n').map((l) => l.trim()).filter((l) => l.length > 10);
  if (lines.length > 0) {
    return lines.slice(0, 3);
  }

  // Last resort: return the whole thing as one reply
  const trimmed = raw.trim();
  return trimmed.length > 0 ? [trimmed] : [];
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
        loadGenerator(msg.requestId);
      }
      break;
    }

    case 'CLASSIFY_FIELD': {
      classifyField(msg.requestId, msg.fieldMeta);
      break;
    }

    case 'GENERATE_REPLIES': {
      generateReplies(msg.requestId, msg.selectedText, msg.context);
      break;
    }

    case 'GENERATE_COMPLETION': {
      generateCompletion(msg.requestId, msg.precedingText, msg.context);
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
