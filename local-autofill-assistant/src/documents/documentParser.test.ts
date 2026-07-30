import { describe, it, expect } from 'vitest';
import { normalizeExtractedText, validateExtractionQuality } from './documentParser';

// ---------------------------------------------------------------------------
// Text normalization tests
// ---------------------------------------------------------------------------

describe('normalizeExtractedText', () => {
  it('removes null bytes and control characters', () => {
    const input = 'Hello\x00World\x01!\x08Test';
    const result = normalizeExtractedText(input);
    // Control chars are stripped, characters remain adjacent
    expect(result).toBe('HelloWorld!Test');
  });

  it('removes null bytes between words', () => {
    const input = 'Hello \x00 World \x01 Test';
    const result = normalizeExtractedText(input);
    expect(result).toBe('Hello World Test');
  });

  it('normalizes line endings', () => {
    const input = 'Line1\r\nLine2\rLine3\nLine4';
    const result = normalizeExtractedText(input);
    expect(result).toContain('Line1\nLine2\nLine3\nLine4');
  });

  it('collapses excessive spaces', () => {
    const input = 'Hello     World    Test';
    const result = normalizeExtractedText(input);
    expect(result).toBe('Hello World Test');
  });

  it('collapses excessive blank lines', () => {
    const input = 'Section 1\n\n\n\n\n\nSection 2';
    const result = normalizeExtractedText(input);
    expect(result).toBe('Section 1\n\nSection 2');
  });

  it('preserves normal punctuation', () => {
    const input = 'john@example.com — https://example.com (2023-2024)';
    const result = normalizeExtractedText(input);
    expect(result).toContain('john@example.com');
    expect(result).toContain('https://example.com');
    expect(result).toContain('2023-2024');
  });

  it('trims leading and trailing whitespace', () => {
    const input = '   Hello World   ';
    const result = normalizeExtractedText(input);
    expect(result).toBe('Hello World');
  });

  it('handles empty input', () => {
    expect(normalizeExtractedText('')).toBe('');
  });
});

// ---------------------------------------------------------------------------
// Quality validation tests
// ---------------------------------------------------------------------------

describe('validateExtractionQuality', () => {
  it('returns failed for empty text', () => {
    expect(validateExtractionQuality('', 1000)).toBe('failed');
  });

  it('returns failed for very short text', () => {
    expect(validateExtractionQuality('Hi', 50000)).toBe('failed');
  });

  it('returns failed for mostly numeric content (PDF garbage)', () => {
    const garbage = '0.556152 0 0.016602 0.000000 0.520996 0.678711 d1 0.500000 0.000977 -0.013672 0.498535 0.461914 d1 H 2 35 30036 3';
    expect(validateExtractionQuality(garbage, 100000)).toBe('failed');
  });

  it('returns success for normal resume text', () => {
    const resumeText = `
      John Doe
      Frontend Developer
      
      Experience
      Siemens Technology and Services Private Limited
      Software Engineer, January 2022 - Present
      
      Skills
      React, TypeScript, Angular, Node.js, Python
      
      Education
      MIT, B.S. Computer Science, 2020
    `.trim();
    expect(validateExtractionQuality(resumeText, 5000)).toBe('success');
  });

  it('returns failed for excessive numeric sequences (overwhelms text)', () => {
    const mixedContent = 'John Doe Resume ' + Array(50).fill('0.5 1.2 3.4').join(' ');
    // Letter ratio is too low so it's classified as failed
    expect(validateExtractionQuality(mixedContent, 5000)).toBe('failed');
  });

  it('returns low-quality for content with many numeric triplets', () => {
    // Enough text to pass letter ratio (>0.25) but numeric runs exceed 30% of words
    const realText = 'John Doe Frontend Developer at Siemens working on React TypeScript projects building scalable enterprise web applications';
    const numericRuns = Array(20).fill('1 2 3').join(' ');
    const mixedContent = realText + ' ' + numericRuns;
    expect(validateExtractionQuality(mixedContent, 5000)).toBe('low-quality');
  });

  it('returns failed when letter ratio is too low', () => {
    const numericGarbage = Array(100).fill('123.456 789.012').join(' ');
    expect(validateExtractionQuality(numericGarbage, 5000)).toBe('failed');
  });

  it('returns low-quality for short valid text from small file (few words)', () => {
    const text = 'Cover Letter for Application at Google Inc.';
    // Less than 10 words from a small file returns low-quality
    expect(validateExtractionQuality(text, 500)).toBe('low-quality');
  });

  it('returns success for longer valid text', () => {
    const text = 'Cover Letter for Application at Google Inc. I am writing to express my strong interest in the Software Engineer position. I have five years of experience in full-stack development.';
    expect(validateExtractionQuality(text, 500)).toBe('success');
  });
});
