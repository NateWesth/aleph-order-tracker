// Mirrors normalizePONumber / poReferenceKeys in src/lib/poTracking.ts.
// "PO-4630", "PO4630" and "po 4630" are the same purchase order.
export const normalizePONumber = (value: unknown) => String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Every PO-number-like key found in the free text a supplier invoice carries. */
export function poReferenceKeys(reference: unknown): string[] {
  const text = String(reference ?? '').toUpperCase()
  const tokens = text.split(/[\s,;/|]+/).map(normalizePONumber)
  const embedded = [...text.matchAll(/[A-Z]*PO[\s\-_.#:]*\d+/g)].map((match) => normalizePONumber(match[0]))
  return [...new Set([normalizePONumber(text), ...tokens, ...embedded])].filter((key) => key.length >= 3 && /\d/.test(key))
}
