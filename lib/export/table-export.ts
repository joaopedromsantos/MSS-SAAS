import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import {
  PDF_FOOT_STYLES,
  PDF_HEAD_STYLES,
  PDF_TABLE_STYLES,
  drawContained,
  drawPageFooters,
  escapeCsv,
  fmtQty,
  loadImage,
  loadJsPdf,
} from "./shared";

export type ExportFormat = "txt" | "csv" | "pdf";

export type ExportCellValue = string | number | null | undefined;

export interface ExportColumn<T> {
  header: string;
  value: (row: T) => ExportCellValue;
  /** Números são alinhados à direita e formatados como 1.234. */
  numeric?: boolean;
  /** Soma a coluna na linha TOTAL. */
  total?: boolean;
  /** Largura fixa no PDF (mm). Sem ela, o PDF distribui o espaço. */
  pdfWidth?: number;
}

export interface ExportSummaryLine {
  label: string;
  value: string;
}

export interface TableExportConfig<T> {
  /** Parte do sistema: "Estoque", "Pedidos", "Entregas"... */
  title: string;
  /** Tabela exportada: "Saldo Consolidado", "Pendentes"... */
  subtitle: string;
  /** Prefixo do arquivo, ex.: "estoque-saldo-consolidado". */
  filename: string;
  columns: ExportColumn<T>[];
  /** Quadro de resumo depois da tabela (ex.: total por tipo de saca). */
  summary?: (rows: T[]) => {
    title: string;
    headers: string[];
    rows: string[][];
    numericFrom?: number;
  } | null;
  /** Linhas soltas depois da tabela (ex.: Entradas / Saídas). */
  summaryLines?: (rows: T[]) => ExportSummaryLine[];
}

export interface ExportContext {
  /** Filtros ativos, já descritos: ["Cliente: Cooxupé", "Peso: 60 kg"]. */
  filters: string[];
  generatedAt: Date;
  origin: string;
}

function cellText<T>(col: ExportColumn<T>, row: T): string {
  const v = col.value(row);
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return col.numeric ? fmtQty(v) : String(v);
  return v;
}

function totals<T>(columns: ExportColumn<T>[], rows: T[]): (number | null)[] {
  return columns.map((c) =>
    c.total
      ? rows.reduce((acc, r) => {
          const v = c.value(r);
          return acc + (typeof v === "number" ? v : 0);
        }, 0)
      : null,
  );
}

function hasTotals<T>(columns: ExportColumn<T>[]): boolean {
  return columns.some((c) => c.total);
}

function generatedLabel(d: Date): string {
  return format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

// ---------------------------------------------------------------------------
// TXT
// ---------------------------------------------------------------------------

export function buildTableTxt<T>(
  config: TableExportConfig<T>,
  rows: T[],
  ctx: ExportContext,
): Blob {
  const { columns } = config;
  const MAX = 40;
  const body = rows.map((r) => columns.map((c) => cellText(c, r).slice(0, MAX)));
  const sums = totals(columns, rows);
  const totalRow = hasTotals(columns)
    ? columns.map((c, i) =>
        i === 0 ? "TOTAL" : sums[i] !== null ? fmtQty(sums[i] as number) : "",
      )
    : null;

  const widths = columns.map((c, i) =>
    Math.max(
      c.header.length,
      ...body.map((r) => r[i].length),
      totalRow ? totalRow[i].length : 0,
    ),
  );
  const line = (cells: string[]) =>
    cells
      .map((cell, i) =>
        columns[i].numeric ? cell.padStart(widths[i]) : cell.padEnd(widths[i]),
      )
      .join(" | ")
      .trimEnd();
  const sep = "-".repeat(
    widths.reduce((a, w) => a + w, 0) + (widths.length - 1) * 3,
  );

  const out: string[] = [];
  out.push(`MARCELO SILK SCREEN — ${config.title.toUpperCase()}`);
  out.push(config.subtitle);
  out.push(`Gerado em: ${generatedLabel(ctx.generatedAt)}`);
  if (ctx.filters.length) out.push(`Filtros: ${ctx.filters.join(" · ")}`);
  out.push(`Registros: ${rows.length}`);
  out.push("");
  out.push(line(columns.map((c) => c.header.toUpperCase())));
  out.push(sep);
  for (const r of body) out.push(line(r));
  out.push(sep);
  if (totalRow) out.push(line(totalRow));

  const summary = config.summary?.(rows);
  if (summary && summary.rows.length) {
    out.push("");
    out.push(summary.title.toUpperCase());
    for (const r of summary.rows) {
      out.push(`  ${r[0].padEnd(30)} ${r.slice(1).map((v) => v.padStart(10)).join(" ")}`);
    }
  }
  const lines = config.summaryLines?.(rows) ?? [];
  if (lines.length) {
    out.push("");
    for (const l of lines) out.push(`${l.label}: ${l.value}`);
  }
  return new Blob([out.join("\n")], { type: "text/plain;charset=utf-8" });
}

// ---------------------------------------------------------------------------
// CSV (abre no Excel)
// ---------------------------------------------------------------------------

export function buildTableCsv<T>(
  config: TableExportConfig<T>,
  rows: T[],
): Blob {
  const { columns } = config;
  const toRow = (cells: string[]) => cells.map(escapeCsv).join(";");
  const lines = [toRow(columns.map((c) => c.header))];
  for (const r of rows) {
    lines.push(
      toRow(
        columns.map((c) => {
          const v = c.value(r);
          if (v === null || v === undefined) return "";
          return String(v);
        }),
      ),
    );
  }
  if (hasTotals(columns)) {
    const sums = totals(columns, rows);
    lines.push(
      toRow(
        columns.map((_, i) =>
          i === 0 ? "TOTAL" : sums[i] !== null ? String(sums[i]) : "",
        ),
      ),
    );
  }
  const summary = config.summary?.(rows);
  if (summary && summary.rows.length) {
    lines.push("");
    lines.push(toRow([summary.title]));
    lines.push(toRow(summary.headers));
    for (const r of summary.rows) lines.push(toRow(r.map((v) => v.replace(/\./g, ""))));
  }
  for (const l of config.summaryLines?.(rows) ?? []) {
    lines.push(toRow([l.label, l.value.replace(/\./g, "")]));
  }
  return new Blob(["﻿" + lines.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
}

// ---------------------------------------------------------------------------
// PDF — tabela quebra entre páginas e repete o cabeçalho
// ---------------------------------------------------------------------------

export async function buildTablePdf<T>(
  config: TableExportConfig<T>,
  rows: T[],
  ctx: ExportContext,
): Promise<Blob> {
  const { jsPDF, autoTable } = await loadJsPdf();
  const { columns } = config;

  const landscape = columns.length > 7;
  const doc = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: landscape ? "landscape" : "portrait",
    compress: true,
  });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 12;

  // ---- Cabeçalho: logo + título (parte do sistema) + subtítulo (tabela) ----
  const logo = await loadImage(`${ctx.origin}/images/logo.png`, 600, true);
  const headerH = 16;
  let titleX = margin;
  if (logo) {
    const w = Math.min(48, (logo.w / logo.h) * headerH);
    drawContained(doc, logo, margin, margin, w, headerH, "left");
    titleX = margin + w + 5;
  }
  doc.setTextColor(17, 17, 17);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(config.title, titleX, margin + 6.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(config.subtitle, titleX, margin + 12.5);

  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text(`Gerado em ${generatedLabel(ctx.generatedAt)}`, pageW - margin, margin + 6.5, {
    align: "right",
  });
  doc.text(`${rows.length} registro(s)`, pageW - margin, margin + 12.5, {
    align: "right",
  });

  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.5);
  doc.line(margin, margin + headerH + 3, pageW - margin, margin + headerH + 3);

  let startY = margin + headerH + 7;
  if (ctx.filters.length) {
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    const text = doc.splitTextToSize(
      `Filtros: ${ctx.filters.join("  ·  ")}`,
      pageW - margin * 2,
    ) as string[];
    doc.text(text, margin, startY);
    startY += text.length * 4 + 2;
  }

  // ---- Tabela principal ----
  const sums = totals(columns, rows);
  const columnStyles: Record<number, { cellWidth?: number; halign?: "right" }> = {};
  columns.forEach((c, i) => {
    columnStyles[i] = {
      ...(c.pdfWidth ? { cellWidth: c.pdfWidth } : {}),
      ...(c.numeric ? { halign: "right" } : {}),
    };
  });

  autoTable(doc, {
    startY,
    margin: { left: margin, right: margin, bottom: 14, top: 14 },
    head: [
      columns.map((c) => ({
        content: c.header,
        styles: c.numeric ? { halign: "right" as const } : {},
      })),
    ],
    body: rows.length
      ? rows.map((r) => columns.map((c) => cellText(c, r)))
      : [[{ content: "Nenhum registro.", colSpan: columns.length, styles: { halign: "center" as const } }]],
    foot: hasTotals(columns) && rows.length
      ? [
          columns.map((c, i) => ({
            content: i === 0 ? "TOTAL" : sums[i] !== null ? fmtQty(sums[i] as number) : "",
            styles: c.numeric ? { halign: "right" as const } : {},
          })),
        ]
      : undefined,
    showHead: "everyPage",
    showFoot: "lastPage",
    theme: "grid",
    styles: PDF_TABLE_STYLES,
    headStyles: PDF_HEAD_STYLES,
    footStyles: PDF_FOOT_STYLES,
    alternateRowStyles: { fillColor: [252, 252, 253] },
    rowPageBreak: "avoid",
    columnStyles,
  });

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // ---- Resumo ----
  const summary = config.summary?.(rows);
  if (summary && summary.rows.length) {
    const numericFrom = summary.numericFrom ?? 1;
    autoTable(doc, {
      startY: y + 8,
      margin: { left: margin, right: margin, bottom: 14, top: 14 },
      tableWidth: Math.min(120, pageW - margin * 2),
      head: [
        [
          {
            content: summary.title,
            colSpan: summary.headers.length,
            styles: {
              fillColor: [255, 255, 255],
              fontSize: 10,
              cellPadding: { left: 0, top: 1, bottom: 2 },
              lineWidth: 0,
            },
          },
        ],
        summary.headers.map((h, i) => ({
          content: h,
          styles: i >= numericFrom ? { halign: "right" as const } : {},
        })),
      ],
      body: summary.rows.map((r) =>
        r.map((v, i) => ({
          content: v,
          styles: {
            ...(i >= numericFrom ? { halign: "right" as const } : {}),
            ...(r[0] === "TOTAL"
              ? { fontStyle: "bold" as const, fillColor: [250, 250, 250] as [number, number, number] }
              : {}),
          },
        })),
      ),
      theme: "grid",
      styles: PDF_TABLE_STYLES,
      headStyles: PDF_HEAD_STYLES,
      rowPageBreak: "avoid",
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  }

  const lines = config.summaryLines?.(rows) ?? [];
  if (lines.length) {
    autoTable(doc, {
      startY: y + 6,
      margin: { left: margin, right: margin, bottom: 14, top: 14 },
      tableWidth: Math.min(120, pageW - margin * 2),
      body: lines.map((l) => [
        { content: l.label, styles: { fontStyle: "bold" as const } },
        { content: l.value, styles: { halign: "right" as const } },
      ]),
      theme: "grid",
      styles: PDF_TABLE_STYLES,
      rowPageBreak: "avoid",
    });
  }

  drawPageFooters(
    doc,
    `Marcelo Silk Screen · ${config.title} · ${config.subtitle}`,
    margin,
  );
  doc.setProperties({
    title: `${config.title} - ${config.subtitle}`,
    author: "Marcelo Silk Screen",
    creator: "Marcelo Silk Screen",
  });
  return doc.output("blob");
}
