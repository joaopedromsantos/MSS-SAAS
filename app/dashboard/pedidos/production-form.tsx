"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Trash2, Upload } from "lucide-react";

import { updateProductionStatus } from "@/actions/orders";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image-compression";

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

function pathFromPublicUrl(url: string): string | null {
  const marker = `/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split("?")[0];
}

export function ProductionForm({ orderId, onSuccess }: ProductionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [removingUrl, setRemovingUrl] = useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [completedDate, setCompletedDate] = useState<string>(todayDateInput());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  async function uploadSingleFile(file: File): Promise<string | null> {
    const fileToUpload = await compressImage(file);
    if (fileToUpload.size > 25 * 1024 * 1024) {
      toast.error(
        `"${file.name}" maior que 25 MB. Reduza o tamanho e tente novamente.`,
      );
      return null;
    }
    const supabase = createBrowserClient();
    const ext = (fileToUpload.name.split(".").pop() ?? "bin").toLowerCase();
    const path = `producao/${orderId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, fileToUpload, {
        cacheControl: "3600",
        upsert: false,
        contentType: fileToUpload.type || undefined,
      });

    if (uploadError) {
      console.error("[producao:upload]", uploadError);
      toast.error(
        `Erro ao enviar "${file.name}": ${uploadError.message}. ` +
          "Verifique se o bucket 'anexos_pedidos' tem políticas de upload.",
      );
      return null;
    }

    const { data: publicData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(path);

    if (!publicData?.publicUrl) {
      toast.error(
        "Upload feito, mas não foi possível obter URL pública. " +
          "Confirme se o bucket 'anexos_pedidos' está marcado como público.",
      );
      return null;
    }
    return publicData.publicUrl;
  }

  async function handlePhotoUpload(files: FileList) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of list) {
        const url = await uploadSingleFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        setPhotoUrls((prev) => [...prev, ...uploaded]);
        toast.success(
          uploaded.length === 1
            ? "Foto enviada!"
            : `${uploaded.length} fotos enviadas!`,
        );
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemovePhoto(url: string) {
    setRemovingUrl(url);
    try {
      const path = pathFromPublicUrl(url);
      if (path) {
        const supabase = createBrowserClient();
        const { error } = await supabase.storage
          .from(STORAGE_BUCKET)
          .remove([path]);
        if (error) {
          toast.error(`Erro ao remover foto: ${error.message}`);
          return;
        }
      }
      setPhotoUrls((prev) => prev.filter((u) => u !== url));
      toast.success("Foto removida!");
    } finally {
      setRemovingUrl(null);
    }
  }

  function onSubmit() {
    startTransition(async () => {
      const result = await updateProductionStatus(orderId, {
        production_status: "COMPLETED",
        production_photo_urls: photoUrls,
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

  const disabled = isPending || isUploading || removingUrl !== null;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Envie uma ou mais fotos da produção (opcional) e marque o pedido como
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
        <label className="text-sm font-medium">
          Fotos da Produção{" "}
          <span className="text-muted-foreground text-xs">
            (opcional — pode enviar múltiplas)
          </span>
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            if (files && files.length > 0) handlePhotoUpload(files);
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            if (files && files.length > 0) handlePhotoUpload(files);
          }}
        />

        {photoUrls.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photoUrls.map((url) => {
              const removing = removingUrl === url;
              return (
                <div
                  key={url}
                  className="rounded-md border bg-muted/30 p-2 space-y-2"
                >
                  <a href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="Foto da produção"
                      className="h-24 w-full rounded border bg-white object-contain"
                      onError={(e) => {
                        const img = e.currentTarget;
                        img.style.display = "none";
                      }}
                    />
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-full text-red-600 hover:text-red-700 text-xs"
                    disabled={disabled}
                    onClick={() => handleRemovePhoto(url)}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    {removing ? "A remover..." : "Remover"}
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? "A enviar..." : "Escolher arquivo"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera className="mr-2 h-4 w-4" />
            Tirar foto
          </Button>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="button" onClick={onSubmit} disabled={disabled}>
          {isPending ? "A concluir..." : "Concluir produção"}
        </Button>
      </div>
    </div>
  );
}
