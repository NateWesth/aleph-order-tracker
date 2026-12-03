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
