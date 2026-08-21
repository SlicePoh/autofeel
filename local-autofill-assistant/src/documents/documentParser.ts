// ---------------------------------------------------------------------------
// Document Parser — proper text extraction for PDF, DOCX, TXT
// ---------------------------------------------------------------------------

export interface ParsedDocument {
  fileName: string;
  mimeType: string;
  extractedText: string;
  characterCount: number;
  extractionStatus: 'success' | 'failed' | 'low-quality';
  parserVersion: number;
}

// Current parser version — bump when extraction logic changes
export const PARSER_VERSION = 2;

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export async function parseDocument(file: File): Promise<ParsedDocument> {
  const base = {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    parserVersion: PARSER_VERSION,
  };

  try {
    let rawText: string;

    if (isTextFile(file)) {
      rawText = await extractTxtText(file);
    } else if (isPdfFile(file)) {
      rawText = await extractPdfText(file);
    } else if (isDocxFile(file)) {
      rawText = await extractDocxText(file);
    } else {
      return {
        ...base,
        extractedText: '',
        characterCount: 0,
        extractionStatus: 'failed',
      };
    }

    const normalized = normalizeExtractedText(rawText);
    const quality = validateExtractionQuality(normalized, file.size);

    if (quality === 'failed') {
      return {
        ...base,
        extractedText: '',
        characterCount: 0,
        extractionStatus: 'failed',
      };
    }

    return {
      ...base,
      extractedText: normalized,
      characterCount: normalized.length,
      extractionStatus: quality,
    };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.error('[AutoFeel][DocumentParser] Extraction error:', err);
    }
    return {
      ...base,
      extractedText: '',
      characterCount: 0,
      extractionStatus: 'failed',
    };
  }
}

// ---------------------------------------------------------------------------
// File type detection
// ---------------------------------------------------------------------------

function isTextFile(file: File): boolean {
  return (
    file.type === 'text/plain' ||
    file.name.endsWith('.txt') ||
    file.name.endsWith('.rtf')
  );
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.endsWith('.pdf');
}

function isDocxFile(file: File): boolean {
  return (
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.name.endsWith('.docx')
  );
}

// ---------------------------------------------------------------------------
// TXT extraction
// ---------------------------------------------------------------------------

async function extractTxtText(file: File): Promise<string> {
  return file.text();
}

// ---------------------------------------------------------------------------
// PDF extraction via pdfjs-dist
// ---------------------------------------------------------------------------

async function extractPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  // Dynamic import to avoid bundling into content script
  const pdfjsLib = await import('pdfjs-dist');

  // Load the worker as a packaged, same-origin asset. Vite's `?url` suffix
  // emits the worker file into the build and returns its extension URL
  // (chrome-extension://…/pdf.worker-*.mjs). This is required because the
  // extension's MV3 CSP forbids eval (the "fake worker" fallback) and blob:
  // workers (the `?worker` inline approach) — only 'self' packaged scripts
  // are allowed.
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pages: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const pageText = content.items
      .filter((item): item is Extract<typeof item, { str: string }> => 'str' in item)
      .map((item) => (item as { str: string }).str)
      .join(' ');

    if (pageText.trim()) {
      pages.push(pageText);
    }
  }

  return pages.join('\n\n');
}

// ---------------------------------------------------------------------------
// DOCX extraction via mammoth
// ---------------------------------------------------------------------------

async function extractDocxText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  // Dynamic import to avoid bundling into content script
  const mammoth = await import('mammoth');

  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

// ---------------------------------------------------------------------------
// Text normalization
// ---------------------------------------------------------------------------

export function normalizeExtractedText(text: string): string {
  return (
    text
      // Remove null bytes and control characters (keep newlines, tabs)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      // Normalize line endings
      .replaceAll('\r\n', '\n')
      .replaceAll('\r', '\n')
      // Collapse excessive spaces (keep single spaces)
      .replace(/[^\S\n]+/g, ' ')
      // Collapse 3+ consecutive blank lines into 2
      .replace(/\n{3,}/g, '\n\n')
      // Trim lines
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      // Trim overall
      .trim()
  );
}

// ---------------------------------------------------------------------------
// Quality validation
// ---------------------------------------------------------------------------

// Count runs of 3+ consecutive purely-numeric tokens (PDF-garbage heuristic).
// Uses token iteration to avoid super-linear regex backtracking.
function countNumericRuns(text: string): number {
  const isNumericToken = (t: string): boolean => /^\d+(\.\d+)?$/.test(t);
  let runs = 0;
  let consecutive = 0;
  for (const token of text.split(/\s+/)) {
    if (isNumericToken(token)) {
      consecutive++;
      if (consecutive % 3 === 0) runs++;
    } else {
      consecutive = 0;
    }
  }
  return runs;
}

export function validateExtractionQuality(
  text: string,
  fileSize: number,
): 'success' | 'low-quality' | 'failed' {
  // Empty or near-empty
  if (text.length < 20) return 'failed';

  // Count letters vs non-whitespace
  const nonWhitespace = text.replace(/\s/g, '');
  if (nonWhitespace.length === 0) return 'failed';

  const letterCount = (text.match(/[a-zA-Z]/g) || []).length;
  const letterRatio = letterCount / nonWhitespace.length;

  // If letters make up less than 25% of content, it's likely garbage
  if (letterRatio < 0.25) return 'failed';

  // Word count check — a reasonable document should have multiple words
  const words = text.split(/\s+/).filter((w) => w.length > 1);
  if (words.length < 10) {
    // Small file might legitimately have few words
    if (fileSize > 10000) return 'failed';
    return 'low-quality';
  }

  // Check for excessive numeric/operator sequences (PDF garbage indicator).
  if (countNumericRuns(text) > words.length * 0.3) return 'low-quality';

  // Ratio of unique words (very low = repetitive garbage)
  const uniqueWords = new Set(words.map((w) => w.toLowerCase()));
  if (uniqueWords.size < words.length * 0.05 && words.length > 50) return 'low-quality';

  return 'success';
}
