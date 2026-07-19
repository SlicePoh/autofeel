# Feature 14 — Testing & Polish

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. All features (01-13) are implemented.

## Task

Add comprehensive testing and polish the extension for release.

### 1. Unit tests with Vitest

Create test files alongside source modules:

**`src/autofill/ruleEngine.test.ts`**
- Test all autocomplete attribute mappings
- Test input type matching
- Test name/id keyword matching
- Test label text matching
- Test placeholder matching
- Test confidence ordering
- Test that password/cc fields return null
- Test edge cases: empty strings, missing attributes, special characters

**`src/autofill/fieldDetector.test.ts`**
- Mock DOM elements with various attribute combinations
- Test label resolution priority
- Test heading detection
- Test security filters
- Test contenteditable detection

**`src/storage/profileStore.test.ts`**
- Test CRUD operations with mock IndexedDB (use `fake-indexeddb`)
- Test Zod validation on read
- Test default profile creation
- Test import/export

**`src/messaging/types.test.ts`**
- Test all Zod schemas validate correct messages
- Test that malformed messages are rejected

**`src/ai/prompts.test.ts`**
- Test prompt builders produce valid strings
- Test context truncation works
- Test special character escaping in prompts

### 2. E2E tests with Playwright

**`tests/e2e/autofill.spec.ts`**

Create a test HTML page (`tests/fixtures/test-form.html`) with:
- Standard form fields (name, email, phone, address)
- Ambiguous fields (custom labels)
- Password field (should be skipped)
- Credit card fields (should be skipped)
- Contenteditable region
- Textarea for reply testing

Test scenarios:
1. Extension loads and content script activates
2. Focusing email field shows suggestion
3. Accepting suggestion fills the field
4. Dismissing suggestion leaves field empty
5. Password field is ignored
6. Quick tab-through doesn't spam suggestions

### 3. Test configuration

Set up in `vitest.config.ts`:
- jsdom environment for DOM tests
- Coverage reporting
- Mock chrome APIs using a helper

### 4. Polish checklist

- [ ] Extension icon (16, 32, 48, 128px variants)
- [ ] Popup looks clean with Tailwind
- [ ] Options page is well-organized with tabs
- [ ] Suggestion card is unobtrusive
- [ ] Error states show helpful messages
- [ ] Loading states are smooth
- [ ] Keyboard navigation works throughout
- [ ] Extension works after Chrome restart
- [ ] No console errors on common sites (Google, GitHub, LinkedIn, X)

### 5. Performance audit

- [ ] Content script doesn't slow page load measurably
- [ ] Rule engine responds in < 5ms
- [ ] Suggestion card appears within 100ms of rule match
- [ ] Model loading progress is shown accurately
- [ ] Memory usage is reasonable (< 50MB without model loaded)

## Acceptance Criteria

- [ ] All unit tests pass
- [ ] E2E tests pass on the test fixture page
- [ ] Code coverage > 70% for core modules (rule engine, field detection, storage)
- [ ] No TypeScript errors
- [ ] Extension loads cleanly in Chrome and Edge
- [ ] Visual polish passes the checklist above
