# Storage Layer — Skill

## When This Applies

Follow these rules whenever you create or modify any code in `src/storage/`.

## Storage Architecture

AutoFeel uses two storage tiers:

### Tier 1: chrome.storage.local

**Use for:** Settings, feature flags, preferences, lightweight config.

- Max ~5MB per extension
- Synchronous-feeling API (but actually async)
- Survives extension updates
- Accessible from background, popup, options, and content scripts

**Patterns:**
- Always define a default settings object
- Use `chrome.storage.onChanged` for reactive updates across contexts
- Never store large data here — use IndexedDB instead

### Tier 2: IndexedDB via `idb`

**Use for:** User profiles, reply templates, accepted suggestion history, model metadata.

- Practically unlimited storage
- Structured queries via object stores and indexes
- Only accessible from same-origin contexts (background, popup, options — NOT content scripts directly)

**Patterns:**
- Always use the `idb` library, never raw IndexedDB API
- Wrap all DB access in typed helper functions
- Content scripts must request data via message passing to the background worker
- Validate data with Zod on every read (data may be stale or from a previous schema version)
- Use `crypto.randomUUID()` for record IDs

## Rules

1. **Never store passwords, credit card numbers, or health data.**
2. **Validate on read, not just write.** Storage can contain data from old schema versions.
3. **Default gracefully.** If a field is missing, use the Zod `.default()` value.
4. **Content scripts cannot access IndexedDB directly** in MV3 content script world. Always go through the background service worker via messaging.
5. **Keep profile data flat.** Do not nest objects inside profile — keep it a single-level key-value map matching the canonical profile slots.
6. **Log accepted suggestions** with timestamp and source (rule vs AI) for future analytics/improvement.
7. **Provide a JSON export/import** path for profile data so users can back up or migrate.
