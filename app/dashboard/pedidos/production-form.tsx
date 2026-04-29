"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Upload } from "lucide-react";

import { updateProductionStatus } from "@/actions/orders";
import { createClient as createBrowserClient } from "@/lib/supabase/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const STORAGE_BUCKET = "anexos_pedidos";

interface ProductionFormProps {
  orderId: string;
  onSuccess?: () => void;
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(value: string): string | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

export function ProductionForm({ orderId, onSuccess }: ProductionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [completedDate, setCompletedDate] = useState<string>(todayDateInput());
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handlePhotoUpload(file: File) {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Arquivo maior que 25 MB. Reduza o tamanho e tente novamente.");
      return;
    }
    setIsUploading(true);
    try {
      const supabase = createBrowserClient();
      const ext = (file.name.split(".").pop() ?? "bin").toLowerCase();
      const path = `producao/${orderId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type || undefined,
        });

      if (uploadError) {
        console.error("[producao:upload]", uploadError);
        toast.error(
          `Erro ao enviar foto: ${uploadError.message}. ` +
            "Verifique se o bucket 'anexos_pedidos' existe e tem políticas de upload no Supabase.",
        );
        return;
      }

      const { data: publicData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(path);

      if (!publicData?.publicUrl) {
        toast.error(
          "Upload feito, mas não foi possível obter URL pública. " +
            "Confirme se o bucket 'anexos_pedidos' está marcado como público.",
        );
        return;
      }

      setPhotoUrl(publicData.publicUrl);
      setPhotoPath(path);
      setPhotoFileName(file.name);
      toast.success("Foto enviada!");
    } catch (err) {
      console.error("[producao:upload:exception]", err);
      toast.error(
        err instanceof Error
          ? `Erro inesperado ao enviar foto: ${err.message}`
          : "Erro inesperado ao enviar foto.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemovePhoto() {
    setIsRemoving(true);
    try {
      if (photoPath) {
        const supabase = createBrowserClient();
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .remove([photoPath]);
        if (error) {
          toast.error(`Erro ao remover foto: ${error.message}`);
          return;
        }
      }
      setPhotoUrl(null);
      setPhotoPath(null);
      setPhotoFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Foto removida!");
    } finally {
      setIsRemoving(false);
    }
  }

  function onSubmit() {
    startTransition(async () => {
      const result = await updateProductionStatus(orderId, {
        production_status: "COMPLETED",
        production_photo_url: photoUrl ?? undefined,
        production_completed_at:
          toIsoDate(completedDate) ?? new Date().toISOString(),
      });

      if (result?.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Produção concluída!");
      router.refresh();
      if (onSuccess) onSuccess();
    });
  }

  const disabled = isPending || isUploading || isRemoving;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Envie a foto da sacaria pronta (opcional) e marque o pedido como
        concluído.
      </p>

      <div className="space-y-2">
        <Label htmlFor="production-completed-date">Data da Conclusão</Label>
        <Input
          id="production-completed-date"
          type="date"
          value={completedDate}
          onChange={(e) => setCompletedDate(e.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Foto da Produção</label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handlePhotoUpload(file);
          }}
        />

        {photoUrl ? (
          <div className="rounded-md border bg-muted/30 p-3 space-y-2">
            <a
              href={photoUrl}
              target="_blank"
              rel="noreferrer"
              className="block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt="Pré-visualização da foto da produção"
                className="max-h-48 w-auto rounded border bg-white object-contain"
                onError={(e) => {
                  console.error("[producao:image:load_failed]", photoUrl);
                  const img = e.currentTarget;
                  img.style.display = "none";
                  const fallback = img.nextElementSibling as HTMLElement | null;
                  if (fallback) fallback.style.display = "block";
                }}
              />
              <p
                className="text-xs text-red-600"
                style={{ display: "none" }}
              >
                Não foi possível carregar a pré-visualização. Verifique se o
                bucket é público no Supabase.
              </p>
            </a>
            {photoFileName && (
              <p className="text-xs text-muted-foreground truncate">
                {photoFileName}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                {isUploading ? "A enviar..." : "Substituir"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700"
                disabled={disabled}
                onClick={handleRemovePhoto}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {isRemoving ? "A remover..." : "Remover"}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? "A enviar..." : "Enviar foto"}
          </Button>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <Button type="button" onClick={onSubmit} disabled={disabled}>
          {isPending ? "A concluir..." : "Concluir produção"}
        </Button>
      </div>
    </div>
  );
}
