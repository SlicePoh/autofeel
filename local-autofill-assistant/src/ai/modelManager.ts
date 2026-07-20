import type {
  FieldMeta,
  ProfileSlot,
  WorkerToBackgroundMessage,
} from '../messaging/types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ClassificationResult {
  slot: ProfileSlot;
  confidence: number;
}

export interface ModelStatus {
  classifierLoaded: boolean;
  generatorLoaded: boolean;
  loading: boolean;
  lastProgress: { stage: string; progress: number } | null;
}

export type ProgressCallback = (
  modelType: 'classifier' | 'generator',
  stage: string,
  progress: number,
) => void;

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

// ---------------------------------------------------------------------------
// Timeouts
// ---------------------------------------------------------------------------

const CLASSIFICATION_TIMEOUT_MS = 30_000;
const GENERATION_TIMEOUT_MS = 60_000;
const LOAD_MODEL_TIMEOUT_MS = 120_000; // model downloads can be slow

// ---------------------------------------------------------------------------
// ModelManager — manages the worker and provides a Promise-based API
// ---------------------------------------------------------------------------

let worker: Worker | null = null;
let pendingRequests = new Map<string, PendingRequest>();
let status: ModelStatus = {
  classifierLoaded: false,
  generatorLoaded: false,
  loading: false,
  lastProgress: null,
};
let progressCallback: ProgressCallback | null = null;
let requestCounter = 0;

function nextRequestId(): string {
  return `req_${++requestCounter}_${Date.now()}`;
}

function getWorker(): Worker {
  if (worker) return worker;

  worker = new Worker(
    new URL('./inference.worker.ts', import.meta.url),
    { type: 'module' },
  );

  worker.onmessage = (event: MessageEvent<WorkerToBackgroundMessage>) => {
    handleWorkerMessage(event.data);
  };

  worker.onerror = (event) => {
    console.error('AutoFeel: worker error', event.message);
    // Reject all pending requests
    for (const [, pending] of pendingRequests) {
      clearTimeout(pending.timer);
      pending.reject(new Error(`Worker crashed: ${event.message}`));
    }
    pendingRequests.clear();
    worker = null;
    status.classifierLoaded = false;
    status.generatorLoaded = false;
    status.loading = false;
  };

  return worker;
}

function handleWorkerMessage(msg: WorkerToBackgroundMessage): void {
  switch (msg.type) {
    case 'MODEL_PROGRESS': {
      status.loading = true;
      status.lastProgress = { stage: msg.stage, progress: msg.progress };
      progressCallback?.(msg.modelType, msg.stage, msg.progress);
      break;
    }

    case 'MODEL_READY': {
      if (msg.modelType === 'classifier') status.classifierLoaded = true;
      if (msg.modelType === 'generator') status.generatorLoaded = true;
      status.loading = false;
      status.lastProgress = null;
      resolvePending(msg.requestId, msg);
      break;
    }

    case 'MODEL_UNLOADED': {
      status.classifierLoaded = false;
      status.generatorLoaded = false;
      status.loading = false;
      resolvePending(msg.requestId, msg);
      break;
    }

    case 'CLASSIFICATION_RESULT': {
      resolvePending(msg.requestId, {
        slot: msg.slot,
        confidence: msg.confidence,
      });
      break;
    }

    case 'GENERATION_RESULT': {
      resolvePending(msg.requestId, msg.text);
      break;
    }

    case 'WORKER_ERROR': {
      rejectPending(msg.requestId, new Error(msg.message));
      break;
    }
  }
}

function resolvePending(requestId: string, value: unknown): void {
  const pending = pendingRequests.get(requestId);
  if (!pending) return;
  clearTimeout(pending.timer);
  pendingRequests.delete(requestId);
  pending.resolve(value);
}

function rejectPending(requestId: string, error: Error): void {
  const pending = pendingRequests.get(requestId);
  if (!pending) return;
  clearTimeout(pending.timer);
  pendingRequests.delete(requestId);
  pending.reject(error);
}

function sendToWorker<T>(
  message: Record<string, unknown>,
  timeoutMs: number,
): Promise<T> {
  const requestId = nextRequestId();
  const w = getWorker();

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingRequests.delete(requestId);
      reject(new Error(`Request ${requestId} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    pendingRequests.set(requestId, {
      resolve: resolve as (value: unknown) => void,
      reject,
      timer,
    });

    w.postMessage({ ...message, requestId });
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function ensureModelLoaded(
  modelType: 'classifier' | 'generator',
): Promise<void> {
  if (modelType === 'classifier' && status.classifierLoaded) return;
  if (modelType === 'generator' && status.generatorLoaded) return;

  await sendToWorker(
    { type: 'LOAD_MODEL', modelType },
    LOAD_MODEL_TIMEOUT_MS,
  );
}

export async function classifyField(
  fieldMeta: FieldMeta,
): Promise<ClassificationResult> {
  await ensureModelLoaded('classifier');

  return sendToWorker<ClassificationResult>(
    { type: 'CLASSIFY_FIELD', fieldMeta },
    CLASSIFICATION_TIMEOUT_MS,
  );
}

export async function generateReplies(
  text: string,
  context: string,
): Promise<string[]> {
  await ensureModelLoaded('generator');

  const result = await sendToWorker<string | string[]>(
    { type: 'GENERATE_REPLIES', selectedText: text, context },
    GENERATION_TIMEOUT_MS,
  );

  // Normalize — worker may return string[] directly or a single string
  if (Array.isArray(result)) return result;
  return [result];
}

export async function generateCompletion(
  text: string,
  context: string,
): Promise<string> {
  await ensureModelLoaded('generator');

  const result = await sendToWorker<string | string[]>(
    { type: 'GENERATE_COMPLETION', precedingText: text, context },
    GENERATION_TIMEOUT_MS,
  );

  if (typeof result === 'string') return result;
  return result[0] ?? '';
}

export function getModelStatus(): ModelStatus {
  return { ...status };
}

export async function unloadModel(): Promise<void> {
  if (!worker) return;
  await sendToWorker({ type: 'UNLOAD_MODEL' }, 5_000);
}

export function setProgressCallback(cb: ProgressCallback | null): void {
  progressCallback = cb;
}

export function destroyWorker(): void {
  if (!worker) return;
  for (const [, p] of pendingRequests) {
    clearTimeout(p.timer);
    p.reject(new Error('Worker destroyed'));
  }
  pendingRequests.clear();
  worker.terminate();
  worker = null;
  status = {
    classifierLoaded: false,
    generatorLoaded: false,
    loading: false,
    lastProgress: null,
  };
}
