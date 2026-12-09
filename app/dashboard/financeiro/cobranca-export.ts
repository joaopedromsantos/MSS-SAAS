import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import {
  downloadBlob,
  drawContained,
  drawPageFooters,
  escapeCsv,
  fmtQty,
  formatDate,
  loadImage,
  loadJsPdf,
  safeFilename,
  timestamp,
  weightLabel,
  PDF_FOOT_STYLES,
  PDF_HEAD_STYLES,
  PDF_TABLE_STYLES,
  type LoadedImage,
} from "@/lib/export/shared";

import type { BillingOrder } from "./types";

export { downloadBlob, formatDate, safeFilename, timestamp, weightLabel };

/** Qualquer pedido com quantidade, tipo de saca e peso. */
type CombinationSource = {
  quantity: number | null;
  bag_type: { name: string } | null;
  weight: { name: string } | null;
};

export type CombinationSummary = {
  label: string;
  bagType: string;
  weight: string;
  quantity: number;
  orders: number;
};

/**
 * Agrupa os pedidos por Tipo de Saca + Peso. Só devolve combinações que
 * existem nos pedidos selecionados — nunca gera linhas com 0 unidades.
 */
export function summarizeByCombination(
  orders: CombinationSource[],
): CombinationSummary[] {
  const map = new Map<string, CombinationSummary>();
  for (const o of orders) {
    const bagType = o.bag_type?.name ?? "—";
    const weight = weightLabel(o.weight?.name);
    const key = `${bagType}|${weight}`;
    const current = map.get(key) ?? {
      label: `${bagType} ${weight}`,
      bagType,
      weight,
      quantity: 0,
      orders: 0,
    };
    current.quantity += o.quantity ?? 0;
    current.orders += 1;
    map.set(key, current);
  }
  return Array.from(map.values())
    .filter((c) => c.quantity > 0)
    .sort((a, b) =>
      a.bagType === b.bagType
        ? a.weight.localeCompare(b.weight, "pt-BR", { numeric: true })
        : a.bagType.localeCompare(b.bagType, "pt-BR"),
    );
}

function totalQuantity(orders: BillingOrder[]): number {
  return orders.reduce((acc, o) => acc + (o.quantity ?? 0), 0);
}

// ---------------------------------------------------------------------------
// TXT
// ---------------------------------------------------------------------------

export function buildTxt(orders: BillingOrder[], billedAt: Date): Blob {
  const clientName = orders[0]?.client?.name ?? "—";
  const lines: string[] = [];
  const sep = "-".repeat(110);
  lines.push("MARCELO SILK SCREEN — COBRANÇA DE PEDIDOS");
  lines.push(`Cliente: ${clientName}`);
  lines.push(`Data: ${format(billedAt, "dd/MM/yyyy", { locale: ptBR })}`);
  lines.push(`Total de pedidos: ${orders.length}`);
  lines.push("");
  lines.push(
    [
      "DATA".padEnd(10),
      "ENTREGA".padEnd(10),
      "CLIENTE".padEnd(24),
      "PESO".padEnd(8),
      "TIPO".padEnd(18),
      "OIC".padEnd(10),
      "QTD".padStart(10),
    ].join(" | "),
  );
  lines.push(sep);
  for (const o of orders) {
    lines.push(
      [
        formatDate(o.order_date).padEnd(10),
        (formatDate(o.delivery_date) || "—").padEnd(10),
        (o.client?.name ?? "—").slice(0, 24).padEnd(24),
        weightLabel(o.weight?.name).slice(0, 8).padEnd(8),
        (o.bag_type?.name ?? "—").slice(0, 18).padEnd(18),
        (o.oic ?? "—").slice(0, 10).padEnd(10),
        fmtQty(o.quantity ?? 0).padStart(10),
      ].join(" | "),
    );
  }
  lines.push(sep);
  lines.push("");
  lines.push("RESUMO POR TIPO");
  for (const c of summarizeByCombination(orders)) {
    lines.push(`  ${c.label.padEnd(30)} ${fmtQty(c.quantity).padStart(10)} sacas`);
  }
  lines.push("");
  lines.push(`TOTAL: ${fmtQty(totalQuantity(orders))} sacas`);
  return new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
}

// ---------------------------------------------------------------------------
// CSV (Excel)
// ---------------------------------------------------------------------------

export function buildCsv(orders: BillingOrder[], billedAt: Date): Blob {
  const header = [
    "Data Cobrança",
    "Data Pedido",
    "Entrega",
    "Cliente",
    "Peso (kg)",
    "Tipo de Saca",
    "OIC",
    "Quantidade",
    "Fotos Sacaria",
  ];
  const toRow = (cells: string[]) => cells.map(escapeCsv).join(";");
  const rows = orders.map((o) =>
    toRow([
      format(billedAt, "dd/MM/yyyy", { locale: ptBR }),
      formatDate(o.order_date),
      formatDate(o.delivery_date),
      o.client?.name ?? "",
      o.weight?.name ?? "",
      o.bag_type?.name ?? "",
      o.oic ?? "",
      String(o.quantity ?? 0),
      (o.production_photo_urls ?? []).join(", "),
    ]),
  );
  rows.push("");
  for (const c of summarizeByCombination(orders)) {
    rows.push(toRow(["", "", "", "", "", "", c.label, String(c.quantity), ""]));
  }
  rows.push(
    toRow(["", "", "", "", "", "", "TOTAL", String(totalQuantity(orders)), ""]),
  );
  const csv = "﻿" + [toRow(header), ...rows].join("\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}

// ---------------------------------------------------------------------------
// PDF (gerado direto no navegador com jsPDF — download, sem janela de impressão)
// ---------------------------------------------------------------------------

/** Executa `fn` em paralelo com no máximo `limit` tarefas ao mesmo tempo. */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// Layout (mm, A4 retrato)
const THUMB = 12;
const THUMB_GAP = 1.5;
const PHOTO_COL_W = 4 * THUMB + 3 * THUMB_GAP + 4; // 4 fotos por linha + padding
const THUMBS_PER_ROW = 4;

/** Recorta a imagem em quadrado (estilo object-fit: cover) para a miniatura. */
function squareCrop(img: LoadedImage): Promise<LoadedImage> {
  return new Promise((resolve) => {
    const el = new Image();
    el.onload = () => {
      const side = Math.min(el.width, el.height);
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(img);
      ctx.drawImage(
        el,
        (el.width - side) / 2,
        (el.height - side) / 2,
        side,
        side,
        0,
        0,
        side,
        side,
      );
      resolve({ data: canvas.toDataURL("image/jpeg", 0.82), format: "JPEG", w: side, h: side });
    };
    el.onerror = () => resolve(img);
    el.src = img.data;
  });
}

export async function buildPdf(
  orders: BillingOrder[],
  billedAt: Date,
  origin: string,
): Promise<Blob> {
  const { jsPDF, autoTable } = await loadJsPdf();

  const client = orders[0]?.client;
  const clientName = client?.name ?? "—";
  const totalQty = totalQuantity(orders);
  const summary = summarizeByCombination(orders);

  // Baixa logos e fotos em paralelo (limite para não sobrecarregar).
  const photoUrls = Array.from(
    new Set(orders.flatMap((o) => o.production_photo_urls ?? [])),
  );
  const [mssLogo, clientLogo, photos] = await Promise.all([
    loadImage(`${origin}/images/logo.png`, 600, true),
    client?.logo_url ? loadImage(client.logo_url, 400, true) : Promise.resolve(null),
    mapLimit(photoUrls, 6, async (u) => {
      const img = await loadImage(u, 240);
      return img ? squareCrop(img) : null;
    }),
  ]);
  const photoByUrl = new Map(photoUrls.map((u, i) => [u, photos[i]]));

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 12;
  const billedLabel = format(billedAt, "dd/MM/yyyy", { locale: ptBR });

  // ---- Cabeçalho ----
  const headerH = 16;
  let titleX = margin;
  if (mssLogo) {
    const w = Math.min(48, (mssLogo.w / mssLogo.h) * headerH);
    drawContained(doc, mssLogo, margin, margin, w, headerH, "left");
    titleX = margin + w + 5;
  }
  const clientBoxW = 40;
  if (clientLogo) {
    drawContained(doc, clientLogo, pageW - margin - clientBoxW, margin, clientBoxW, headerH, "right");
  }
  doc.setTextColor(17, 17, 17);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Cobrança de Pedidos", titleX, margin + 6.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(85, 85, 85);
  doc.text(
    `Cliente: ${clientName}  ·  Data: ${billedLabel}  ·  ${orders.length} pedido(s)`,
    titleX,
    margin + 12.5,
    { maxWidth: pageW - titleX - margin - (clientLogo ? clientBoxW + 4 : 0) },
  );
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.5);
  doc.line(margin, margin + headerH + 3, pageW - margin, margin + headerH + 3);

  // ---- Tabela de pedidos ----
  const hasPhotos = photoUrls.length > 0;
  const PHOTO_COL = 7;
  const body = orders.map((o) => [
    formatDate(o.order_date),
    formatDate(o.delivery_date) || "—",
    o.client?.name ?? "—",
    weightLabel(o.weight?.name),
    o.bag_type?.name ?? "—",
    o.oic ?? "—",
    fmtQty(o.quantity ?? 0),
    (o.production_photo_urls ?? []).length ? "" : "—",
  ]);

  const tableStyles = PDF_TABLE_STYLES;
  const headStyles = PDF_HEAD_STYLES;
  const footStyles = PDF_FOOT_STYLES;

  autoTable(doc, {
    startY: margin + headerH + 7,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [["Data", "Entrega", "Cliente", "Peso", "Tipo de Saca", "OIC", "Qtd.", "Fotos"]],
    body,
    foot: [[
      { content: "TOTAL", colSpan: 6, styles: { halign: "right" } },
      { content: fmtQty(totalQty), styles: { halign: "right" } },
      "",
    ]],
    showFoot: "lastPage",
    theme: "grid",
    styles: tableStyles,
    headStyles,
    footStyles,
    rowPageBreak: "avoid",
    columnStyles: {
      0: { cellWidth: 19 },
      1: { cellWidth: 19 },
      3: { cellWidth: 14 },
      5: { cellWidth: 16 },
      6: { cellWidth: 16, halign: "right" },
      [PHOTO_COL]: { cellWidth: hasPhotos ? PHOTO_COL_W : 14 },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 6) {
        data.cell.styles.halign = "right";
      }
      if (data.section === "body" && data.column.index === PHOTO_COL) {
        const n = (orders[data.row.index]?.production_photo_urls ?? []).length;
        if (n > 0) {
          const rows = Math.ceil(n / THUMBS_PER_ROW);
          data.cell.styles.minCellHeight = rows * THUMB + (rows - 1) * THUMB_GAP + 4;
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== PHOTO_COL) return;
      const urls = orders[data.row.index]?.production_photo_urls ?? [];
      if (urls.length === 0) return;
      const rows = Math.ceil(urls.length / THUMBS_PER_ROW);
      const blockH = rows * THUMB + (rows - 1) * THUMB_GAP;
      const x0 = data.cell.x + 2;
      const y0 = data.cell.y + (data.cell.height - blockH) / 2;
      urls.forEach((url, i) => {
        const x = x0 + (i % THUMBS_PER_ROW) * (THUMB + THUMB_GAP);
        const y = y0 + Math.floor(i / THUMBS_PER_ROW) * (THUMB + THUMB_GAP);
        const img = photoByUrl.get(url);
        if (img) {
          doc.addImage(img.data, img.format, x, y, THUMB, THUMB);
        } else {
          doc.setFillColor(243, 244, 246);
          doc.rect(x, y, THUMB, THUMB, "F");
          doc.setFontSize(6);
          doc.setTextColor(107, 114, 128);
          doc.text("foto", x + THUMB / 2, y + THUMB / 2 + 1, { align: "center" });
        }
        doc.setDrawColor(229, 231, 235);
        doc.setLineWidth(0.2);
        doc.rect(x, y, THUMB, THUMB, "S");
        // Área clicável: abre a foto original (URL pública do bucket).
        doc.link(x, y, THUMB, THUMB, { url });
      });
    },
  });

  // jspdf-autotable guarda a última tabela no documento.
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  if (hasPhotos) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(102, 102, 102);
    doc.text("Clique em uma foto para abrir em tamanho original.", margin, y + 4);
    y += 4;
  }

  // ---- Resumo por tipo ----
  autoTable(doc, {
    startY: y + 6,
    margin: { left: margin, right: margin, bottom: 14 },
    tableWidth: 110,
    head: [
      [{ content: "Resumo por tipo", colSpan: 3, styles: { fillColor: [255, 255, 255], fontSize: 10, cellPadding: { left: 0, top: 1, bottom: 2 }, lineWidth: 0 } }],
      ["Tipo de Saca / Peso", { content: "Pedidos", styles: { halign: "right" } }, { content: "Qtd.", styles: { halign: "right" } }],
    ],
    body: summary.map((c) => [c.label, String(c.orders), fmtQty(c.quantity)]),
    foot: [["TOTAL", String(orders.length), fmtQty(totalQty)]],
    theme: "grid",
    styles: tableStyles,
    headStyles,
    footStyles,
    rowPageBreak: "avoid",
    pageBreak: "auto",
    columnStyles: { 1: { halign: "right", cellWidth: 22 }, 2: { halign: "right", cellWidth: 26 } },
    didParseCell: (data) => {
      if (data.section === "foot" && data.column.index > 0) data.cell.styles.halign = "right";
    },
  });

  // ---- Rodapé com paginação ----
  drawPageFooters(doc, `Marcelo Silk Screen · Cobrança ${clientName} · ${billedLabel}`, margin);

  doc.setProperties({
    title: `Cobrança ${clientName} - ${billedLabel}`,
    author: "Marcelo Silk Screen",
    creator: "Marcelo Silk Screen",
  });

  return doc.output("blob");
}
