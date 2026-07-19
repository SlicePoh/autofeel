# Feature 09 — AI Worker Infrastructure

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-08 are complete. The rule-based autofill flow is working.

Also read `features/09-ai-worker/SKILL.md` for AI worker patterns.

## Task

Build the Web Worker infrastructure for local AI inference. This feature sets up the worker shell, model management, and communication protocol — but does NOT implement specific AI tasks yet (those come in features 10 and 11).

### 1. Create `src/ai/inference.worker.ts`

A dedicated Web Worker that:

- Listens for messages from the background service worker
- Handles model lifecycle: load, ready, unload
- Supports two model runtimes:
  - **Transformers.js** for classification tasks
  - **WebLLM** for generation tasks
- Reports progress during model download
- Keeps loaded model instances alive for reuse

#### Message handling:

```
LOAD_MODEL → download/initialize model → report MODEL_PROGRESS → send MODEL_READY
CLASSIFY_FIELD → run classification → send CLASSIFICATION_RESULT
GENERATE_REPLIES → run generation → send GENERATION_RESULT
GENERATE_COMPLETION → run generation → send GENERATION_RESULT
UNLOAD_MODEL → release resources → confirm
```

### 2. Create `src/ai/modelManager.ts`

A module (used from background) that:

- Spawns and manages the worker instance
- Provides typed async methods:
  - `ensureModelLoaded(type: "classifier" | "generator"): Promise<void>`
  - `classifyField(fieldMeta: FieldMeta): Promise<ClassificationResult>`
  - `generateReplies(text: string, context: string): Promise<string[]>`
  - `generateCompletion(text: string, context: string): Promise<string>`
  - `getModelStatus(): ModelStatus`
  - `unloadModel(): Promise<void>`
- Handles the request/response pattern over `postMessage` using a promise map (correlate requests with responses using a `requestId`)
- Reports model download progress via a callback

### 3. Device selection

In the worker, detect hardware capability:

```typescript
async function selectDevice(): Promise<"webgpu" | "wasm"> {
  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) return "webgpu";
    } catch {}
  }
  return "wasm";
}
```

### 4. Model configuration

Create `src/ai/models.ts` with model configs:

```typescript
const MODELS = {
  classifier: {
    name: "Xenova/distilbert-base-uncased",  // or similar small classifier
    task: "zero-shot-classification",
  },
  generator: {
    name: "Phi-3-mini-4k-instruct-q4",  // or similar small instruct model
    // WebLLM model ID
  },
};
```

Keep model choices configurable — these will likely change as better small models emerge.

### 5. Progress reporting

When a model is downloading for the first time:
- Worker sends `MODEL_PROGRESS` messages with `{ stage: "downloading" | "loading" | "ready", progress: 0-100 }`
- Background relays these to the popup/options page for a progress bar
- Content script shows a small loading indicator

### 6. Wire into background

Update `entrypoints/background.ts`:
- Create the worker on first AI request (lazy initialization)
- Forward `CLASSIFY_FIELD` and `GENERATE_*` messages to the worker
- Relay worker responses back to the requesting content script

## Acceptance Criteria

- [ ] Web Worker spawns successfully from background
- [ ] Model manager provides typed async API
- [ ] Request/response correlation works via requestId
- [ ] Device detection selects WebGPU when available, WASM fallback
- [ ] Progress events flow from worker → background
- [ ] Worker stays alive and reuses loaded model
- [ ] Worker can be unloaded to free memory
- [ ] No model is loaded until first AI request (lazy)
