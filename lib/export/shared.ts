// Utilitários de exportação usados no navegador (TXT, CSV e PDF).

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export function safeFilename(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

export function escapeCsv(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function fmtQty(n: number): string {
  return n.toLocaleString("pt-BR");
}

/** Data de exibição (mesmo formato das tabelas do sistema). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR");
}

/** "60" -> "60 kg"; nomes que já trazem unidade ficam como estão. */
export function weightLabel(name: string | null | undefined): string {
  if (!name) return "—";
  const trimmed = name.trim();
  return /^\d+([.,]\d+)?$/.test(trimmed) ? `${trimmed} kg` : trimmed;
}

// ---------------------------------------------------------------------------
// Imagens para PDF
// ---------------------------------------------------------------------------

export type LoadedImage = {
  data: string;
  format: "JPEG" | "PNG";
  w: number;
  h: number;
};

/**
 * Baixa uma imagem e devolve um dataURL redimensionado (canvas). Funciona com
 * qualquer formato que o navegador saiba abrir (jpg, png, webp...).
 */
export async function loadImage(
  url: string,
  maxSide: number,
  keepAlpha = false,
): Promise<LoadedImage | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "force-cache",
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (!keepAlpha) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return keepAlpha
      ? { data: canvas.toDataURL("image/png"), format: "PNG", w, h }
      : { data: canvas.toDataURL("image/jpeg", 0.82), format: "JPEG", w, h };
  } catch {
    return null;
  }
}

/** Desenha a imagem dentro da caixa, mantendo a proporção. */
export function drawContained(
  doc: import("jspdf").jsPDF,
  img: LoadedImage,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  align: "left" | "right" | "center" = "center",
) {
  const ratio = Math.min(boxW / img.w, boxH / img.h);
  const w = img.w * ratio;
  const h = img.h * ratio;
  const dx =
    align === "left" ? 0 : align === "right" ? boxW - w : (boxW - w) / 2;
  doc.addImage(img.data, img.format, x + dx, y + (boxH - h) / 2, w, h);
}

export async function loadJsPdf() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { jsPDF, autoTable };
}

/** Rodapé "Marcelo Silk Screen · ... / Página X de Y" em todas as páginas. */
export function drawPageFooters(
  doc: import("jspdf").jsPDF,
  leftText: string,
  margin: number,
) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(leftText, margin, pageH - 7);
    doc.text(`Página ${i} de ${pages}`, pageW - margin, pageH - 7, {
      align: "right",
    });
  }
}

export const PDF_TABLE_STYLES = {
  font: "helvetica",
  fontSize: 8.5,
  cellPadding: 2,
  lineColor: [204, 204, 204] as [number, number, number],
  lineWidth: 0.2,
  textColor: [17, 17, 17] as [number, number, number],
  valign: "middle" as const,
  overflow: "linebreak" as const,
};

export const PDF_HEAD_STYLES = {
  fillColor: [244, 244, 245] as [number, number, number],
  textColor: [17, 17, 17] as [number, number, number],
  fontStyle: "bold" as const,
};

export const PDF_FOOT_STYLES = {
  fillColor: [250, 250, 250] as [number, number, number],
  textColor: [17, 17, 17] as [number, number, number],
  fontStyle: "bold" as const,
};
