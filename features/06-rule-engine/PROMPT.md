# Feature 06 — Rule Engine

## Context

You are building **AutoFeel**, a privacy-first browser extension. Read `SKILL.md` at the project root. Features 01-05 are complete. Field detection and profile storage are working.

## Task

Build the deterministic rule engine that maps detected fields to profile slots without any AI.

### 1. Create `src/autofill/ruleEngine.ts`

Implement `matchFieldToProfile(fieldMeta: FieldMeta, profile: UserProfile): RuleMatch | null`

#### Return type:

```typescript
interface RuleMatch {
  slot: ProfileSlot;
  value: string;
  confidence: number; // 0.0 to 1.0
  source: "rule";
  matchedOn: string;  // which attribute triggered the match
}
```

### 2. Matching strategy (in priority order)

**Priority 1: `autocomplete` attribute (confidence: 0.95)**

Map standard autocomplete values directly:
```
"email" → email
"tel" → phone
"given-name" → firstName
"family-name" → lastName
"name" → fullName
"organization" → company
"street-address" → address1
"address-line1" → address1
"address-line2" → address2
"address-level2" → city
"address-level1" → state
"postal-code" → postalCode
"country" → country
"url" → website
"tel" → phone
"job-title" → jobTitle  (non-standard but used)
```

**Priority 2: `input type` attribute (confidence: 0.85)**
```
"email" → email
"tel" → phone
"url" → website
```

**Priority 3: `name` / `id` attribute keyword matching (confidence: 0.80)**

Normalize to lowercase, then check if the attribute contains:
```
"email", "e-mail", "e_mail" → email
"phone", "tel", "mobile" → phone
"first_name", "firstname", "fname", "given" → firstName
"last_name", "lastname", "lname", "family", "surname" → lastName
"full_name", "fullname", "name" → fullName
"company", "org", "organization" → company
"address", "street", "addr1", "address1" → address1
"addr2", "address2", "apt", "suite" → address2
"city", "town", "locality" → city
"state", "province", "region" → state
"zip", "postal", "postcode" → postalCode
"country" → country
"website", "url", "homepage" → website
"title", "job_title", "jobtitle" → jobTitle
"linkedin" → linkedin
"bio", "about", "biography" → bio
```

**Priority 4: label text keyword matching (confidence: 0.70)**

Same keyword matching but against the resolved label text.

**Priority 5: placeholder text keyword matching (confidence: 0.60)**

Same keyword matching but against the placeholder.

### 3. Conflict resolution

If multiple rules match, pick the one with the highest confidence. If tied, prefer the higher-priority source (autocomplete > type > name > label > placeholder).

### 4. Wire into background

Update `entrypoints/background.ts` to handle `GET_SUGGESTION` messages:
1. Receive `FieldMeta` from content script
2. Load default profile from storage
3. Run `matchFieldToProfile(fieldMeta, profile)`
4. If match found with confidence >= 0.6, return `SUGGESTION_RESULT` with the value
5. If confidence < 0.6 or no match, return `SUGGESTION_RESULT` with `suggestion: null` (AI classification will handle this later in feature 10)

## Acceptance Criteria

- [ ] Autocomplete attribute mapping works for all standard values
- [ ] Input type matching works for email, tel, url
- [ ] Name/id keyword matching works
- [ ] Label text matching works
- [ ] Placeholder matching works
- [ ] Highest confidence match wins on conflicts
- [ ] Background handler returns suggestions for matched fields
- [ ] Returns null for unrecognized fields
- [ ] No false positives on password or credit card fields
