import { describe, expect, it } from 'vitest';
import { safeDecode } from './hash';

describe('safeDecode', () => {
  it('decodes a plain sheet id unchanged', () => {
    expect(safeDecode('p4a8yffwkt')).toBe('p4a8yffwkt');
  });

  it('decodes percent-escapes', () => {
    expect(safeDecode('abc%20def')).toBe('abc def');
    expect(safeDecode('%E2%9C%93')).toBe('✓');
  });

  it('returns null instead of throwing on malformed escapes', () => {
    // #/print/% and #/receipt/% used to throw URIError and blank the page.
    for (const bad of ['%', '%E0%A4%A', 'abc%', '%zz', '%C0%80x%']) {
      expect(() => safeDecode(bad)).not.toThrow();
      expect(safeDecode(bad)).toBeNull();
    }
  });
});
