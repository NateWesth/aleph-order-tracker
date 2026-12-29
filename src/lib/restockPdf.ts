import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { RESTOCK_MIN_PERIODS, RESTOCK_WINDOW_MONTHS, type RestockSuggestion } from "./buyingSheet";

const INK: [number, number, number] = [24, 27, 33];
const MUTED: [number, number, number] = [110, 116, 128];
const CYAN: [number, number, number] = [14, 165, 233];

export const restockDate = (value?: string | Date | null) => value ? new Date(value).toLocaleDateString("en-ZA", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const restockQty = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);

/** Plain-language reason shown on screen and in the PDF; every figure comes from the suggestion itself. */
export function restockReason(row: RestockSuggestion) {
  return `On ${row.totalOrders} customer order${row.totalOrders === 1 ? "" : "s"} in the last ${RESTOCK_WINDOW_MONTHS} months, in ${row.monthsAppeared} of the ${RESTOCK_WINDOW_MONTHS} monthly periods (at least ${RESTOCK_MIN_PERIODS} needed). ${restockQty(row.totalQuantity)} units in total / ${RESTOCK_WINDOW_MONTHS} months = ${restockQty(row.avgMonthlyQty)} per month. No customer order is waiting for it right now.`;
}

/** Summary table plus the per-product evidence. Synchronous so the click still counts as a user action. */
export function downloadRestockPdf(rows: RestockSuggestion[], asOf: Date) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 14;
  doc.setFillColor(...INK); doc.rect(0, 0, W, 24, "F");
  doc.setFillColor(...CYAN); doc.rect(0, 24, W, 1.2, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.text("Suggested restock", M, 11);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  const windowFrom = rows[0]?.periods[RESTOCK_WINDOW_MONTHS - 1]?.from;
  doc.text(`Calculated ${asOf.toLocaleString("en-ZA")}  -  customer orders from ${restockDate(windowFrom)} to ${restockDate(asOf)}`, M, 18);

  doc.setTextColor(...MUTED); doc.setFontSize(8.5);
  const intro = doc.splitTextToSize(`How this list is built: products that appeared on customer orders in at least ${RESTOCK_MIN_PERIODS} of the last ${RESTOCK_WINDOW_MONTHS} monthly periods and have no customer order waiting for them now. Ranked by the number of different customer orders, not by quantity. Cancelled orders are left out, and each order counts once per product.`, W - M * 2);
  doc.text(intro, M, 32);

  autoTable(doc, {
    startY: 32 + intro.length * 4 + 2, margin: { left: M, right: M },
    head: [["#", "Product", "SKU", "Orders", "Periods", "Units", "Avg / month", "Last ordered"]],
    body: rows.map((row, index) => [index + 1, row.itemName, row.sku, row.totalOrders, `${row.monthsAppeared} of ${RESTOCK_WINDOW_MONTHS}`, restockQty(row.totalQuantity), restockQty(row.avgMonthlyQty), restockDate(row.lastOrderedDate)]),
    styles: { fontSize: 8, cellPadding: 1.6, textColor: INK }, headStyles: { fillColor: INK, textColor: 255 },
    columnStyles: { 0: { cellWidth: 8 }, 3: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
  });
  let y = ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY) + 10;

  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...INK);
  if (y > 265) { doc.addPage(); y = 18; }
  doc.text("Why each product is suggested", M, y); y += 6;

  rows.forEach((row, index) => {
    if (y > 250) { doc.addPage(); y = 18; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...INK);
    const title = doc.splitTextToSize(`${index + 1}. ${row.itemName}  (${row.sku})`, W - M * 2);
    doc.text(title, M, y); y += title.length * 4.2;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
    const reason = doc.splitTextToSize(restockReason(row), W - M * 2);
    doc.text(reason, M, y); y += reason.length * 3.8 + 1;
    autoTable(doc, {
      startY: y, margin: { left: M, right: M }, theme: "plain",
      head: [["Period", "Customer orders", "Units"]],
      body: row.periods.map(period => [`${restockDate(period.from)} to ${restockDate(period.to)}`, period.orders, restockQty(period.quantity)]),
      styles: { fontSize: 8, cellPadding: 1, textColor: INK }, headStyles: { textColor: MUTED, fontStyle: "bold" },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1;
    autoTable(doc, {
      startY: y, margin: { left: M, right: M }, theme: "striped",
      head: [["Customer order", "Order date", "Units"]],
      body: row.orders.map(order => [order.orderNumber || "No order number", restockDate(order.date), restockQty(order.quantity)]),
      styles: { fontSize: 8, cellPadding: 1, textColor: INK }, headStyles: { fillColor: [235, 238, 242], textColor: INK },
      columnStyles: { 2: { halign: "right" } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text("Aleph - Suggested restock", M, 292);
    doc.text(`Page ${page} of ${pages}`, W - M, 292, { align: "right" });
  }
  doc.save(`suggested-restock-${asOf.toISOString().slice(0, 10)}.pdf`);
}
