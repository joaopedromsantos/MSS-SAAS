"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuditMetadata } from "@/types/audit";

interface Props {
  metadata: AuditMetadata;
}

export function LogDetail({ metadata }: Props) {
  const [open, setOpen] = useState(false);

  const isEmpty =
    !metadata ||
    (Object.keys(metadata).length === 0 ? true : false) ||
    (metadata.before == null &&
      metadata.after == null &&
      !metadata.error &&
      Object.keys(metadata).filter(
        (k) => k !== "before" && k !== "after" && k !== "error",
      ).length === 0);

  if (isEmpty) {
    return <span className="text-muted-foreground/40 font-mono text-xs">—</span>;
  }

  return (
    <div className="font-mono text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex items-center gap-1 rounded px-1.5 py-0.5",
          "text-muted-foreground hover:text-foreground hover:bg-muted",
        )}
      >
        {open ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        ver dados
      </button>
      {open && (
        <pre className="mt-1 max-h-[280px] max-w-[480px] overflow-auto rounded border border-border bg-muted/60 p-2 text-[11px] leading-tight text-foreground">
          {JSON.stringify(metadata, null, 2)}
        </pre>
      )}
    </div>
  );
}
