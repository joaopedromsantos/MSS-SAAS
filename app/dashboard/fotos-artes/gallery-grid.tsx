"use client";

import { FileText, ImageOff } from "lucide-react";
import type { GalleryItem } from "./types";

interface GalleryGridProps {
  items: GalleryItem[];
  emptyMessage: string;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-PT");
}

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(url);
}

export function GalleryGrid({ items, emptyMessage }: GalleryGridProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-md border bg-card p-12 text-center text-muted-foreground">
        <ImageOff className="mx-auto h-10 w-10 mb-2 opacity-50" />
        <p className="text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {items.map((item) => {
        const showImage = isImageUrl(item.url);
        return (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="group block rounded-md border bg-card overflow-hidden hover:border-primary transition"
          >
            <div className="aspect-square bg-muted/40 flex items-center justify-center overflow-hidden">
              {showImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={item.url}
                  alt={`${item.client_name} - ${item.bag_type_name}`}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  loading="lazy"
                  onError={(e) => {
                    const img = e.currentTarget;
                    img.style.display = "none";
                    const fb = img.nextElementSibling as HTMLElement | null;
                    if (fb) fb.style.display = "flex";
                  }}
                />
              ) : null}
              <div
                className="h-full w-full flex flex-col items-center justify-center gap-2 text-muted-foreground"
                style={{ display: showImage ? "none" : "flex" }}
              >
                <FileText className="h-10 w-10" />
                <span className="text-xs">Abrir arquivo</span>
              </div>
            </div>
            <div className="p-2 space-y-0.5 text-xs">
              <p className="font-medium truncate" title={item.client_name}>
                {item.client_name}
              </p>
              <p className="text-muted-foreground truncate">
                {item.weight_name} kg · {item.bag_type_name}
              </p>
              <p className="text-muted-foreground">
                {formatDate(item.order_date)} ·{" "}
                {item.quantity.toLocaleString("pt-BR")} sacas
              </p>
              {item.oic && (
                <p className="text-muted-foreground truncate">OIC: {item.oic}</p>
              )}
            </div>
          </a>
        );
      })}
    </div>
  );
}
