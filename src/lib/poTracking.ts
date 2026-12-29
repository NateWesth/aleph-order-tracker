export interface POTrackingLine {
  sku: string;
  name: string;
  description: string;
  quantity: number;
  quantityReceived: number;
  quantityBilled: number;
  outstanding: number;
  rate: number;
}

export interface POTrackingEntry {
  purchaseOrderId: string;
  lines: POTrackingLine[];
  outstandingValue: number;
}

/** "PO-4630", "PO4630" and "po 4630" are the same purchase order. */
export const normalizePONumber = (value: unknown) => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Every PO-number-like key found in the free text a supplier invoice carries. */
export function poReferenceKeys(reference: unknown): string[] {
  const text = String(reference ?? "").toUpperCase();
  const tokens = text.split(/[\s,;/|]+/).map(normalizePONumber);
  const embedded = [...text.matchAll(/[A-Z]*PO[\s\-_.#:]*\d+/g)].map((match) => normalizePONumber(match[0]));
  return [...new Set([normalizePONumber(text), ...tokens, ...embedded])].filter((key) => key.length >= 3 && /\d/.test(key));
}

export type POProgress = "awaiting" | "partial" | "complete";

/**
 * A purchase order is complete the moment a supplier invoice covers it: Zoho
 * reports it billed, an invoice quoting its number was captured, or every
 * line is received or invoiced in full.
 */
export function poProgress(po: { billedStatus?: string | null; matchedBill?: string | null; lines: Pick<POTrackingLine, "quantity" | "quantityReceived" | "quantityBilled">[] }): POProgress {
  const billed = String(po.billedStatus ?? "").trim().toLowerCase();
  if (po.matchedBill || billed === "billed") return "complete";
  const lines = po.lines.filter((line) => Number(line.quantity) > 0);
  const covered = (line: (typeof lines)[number]) => Math.max(Number(line.quantityReceived) || 0, Number(line.quantityBilled) || 0);
  if (lines.length && lines.every((line) => covered(line) >= Number(line.quantity))) return "complete";
  if (billed === "partially_billed" || lines.some((line) => covered(line) > 0)) return "partial";
  return "awaiting";
}

export interface LocalPOCollectionProgress {
  lines: Record<string, number>;
}

export const poTrackingLineKey = (line: Pick<POTrackingLine, "sku" | "name" | "description">) => {
  const sku = String(line.sku || "").trim().toLowerCase();
  if (sku) return `sku:${sku}`;
  return `nm:${String(line.name || "").trim().toLowerCase()}|${String(line.description || "").trim().toLowerCase()}`;
};

/** Apply app-confirmed receipts without changing Zoho's saved source quantities. */
export function applyLocalPOCollectionProgress<T extends POTrackingEntry>(po: T, local?: LocalPOCollectionProgress): T {
  if (!local) return po;
  const lines = po.lines.map((line) => {
    const quantityReceived = Math.min(
      Number(line.quantity) || 0,
      Math.max(Number(line.quantityReceived) || 0, Number(local.lines[poTrackingLineKey(line)]) || 0),
    );
    return { ...line, quantityReceived, outstanding: Math.max(0, Number(line.quantity) - quantityReceived) };
  });
  return {
    ...po,
    lines,
    outstandingValue: Math.round(lines.reduce((sum, line) => sum + line.outstanding * line.rate, 0) * 100) / 100,
  };
}
