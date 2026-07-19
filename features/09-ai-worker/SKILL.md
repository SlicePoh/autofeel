# AI Worker Infrastructure — Skill

## When This Applies

Follow these rules whenever you create or modify code in `src/ai/`, the inference worker, or any code that touches model loading and inference.

## Worker Architecture

### Single worker, multiple models

Use ONE Web Worker for all AI tasks. Do not create separate workers for classification and generation.

The worker holds:
- A classifier model instance (Transformers.js pipeline)
- A generator model instance (WebLLM engine)
- Both are lazily loaded on first use

### Message protocol

All worker communication uses `postMessage` with structured messages:

```typescript
// Every message has:
{
  type: string;       // message type
  requestId: string;  // correlates request → response
  payload: unknown;   // typed per message type
}
```

The background side maintains a `Map<requestId, { resolve, reject }>` to bridge the event-driven worker communication into a Promise-based API.

### Timeout handling

- Set a 30-second timeout for classification requests
- Set a 60-second timeout for generation requests
- If a timeout fires, reject the promise and send an error back to the content script
- Do NOT kill the worker on timeout — the model may still be loading

## Model Loading Rules

1. **Never load a model at extension startup.** Wait until the user actually triggers an AI feature.
2. **Cache aggressively.** Transformers.js and WebLLM both cache models in the browser's Cache API. Don't re-download if cached.
3. **Report progress.** Model downloads can be 50MB-500MB. Always show progress to the user.
4. **Handle download failures.** If download fails, show a clear error. Don't retry automatically — let the user trigger retry.
5. **Allow model switching.** The settings page specifies the model. If the user changes it, unload the current model and load the new one on next request.

## Device Selection

- Prefer WebGPU when `navigator.gpu` is available and an adapter can be obtained
- Fall back to WASM (CPU) otherwise
- Log the selected device so users can troubleshoot performance issues
- Do NOT show a user-facing device selector — auto-detect is sufficient

## Performance Rules

1. **Keep the main thread free.** Never run inference outside the worker.
2. **Limit prompt context.** Cap input text to 512 tokens for classification, 1024 tokens for generation.
3. **Limit output length.** Cap generation to 150 tokens for replies, 50 tokens for completions.
4. **Debounce generation requests.** If a new request arrives while one is in-flight, cancel the previous one.
5. **Stream progress, not tokens.** For V1, return the full generated text at once. Token streaming is a V2 feature.

## Security

1. **Models run locally.** Never send prompts to an external API.
2. **Never include user profile data in prompts.** Prompts contain only field metadata or selected text, never the actual profile values.
3. **Sanitize model output.** Strip any HTML tags from generated text before inserting into the page.
4. **Log model usage.** Track how often AI is invoked vs rules, for the user's own insight (stored locally).

## Error Handling

- If the model fails to load → return a clear error message, suggest checking storage/network
- If inference throws → catch in the worker, return WORKER_ERROR, never crash the worker
- If WebGPU fails → automatically retry with WASM device
- If the worker crashes → background should detect it and recreate on next request
