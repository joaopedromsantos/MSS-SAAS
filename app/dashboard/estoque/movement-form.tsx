"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  createInventoryMovement,
  updateInventoryMovement,
} from "@/actions/inventory";
import {
  createInventoryMovementSchema,
  type CreateInventoryMovementInput,
} from "@/lib/validations";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type MovementFormInitialData = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  type: "IN" | "OUT";
  quantity: number;
  invoice: string | null;
};

interface MovementFormProps {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
  initialData?: MovementFormInitialData | null;
  onSuccess?: () => void;
}

export function MovementForm({
  clients,
  weights,
  bagTypes,
  initialData,
  onSuccess,
}: MovementFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<CreateInventoryMovementInput>({
    resolver: zodResolver(createInventoryMovementSchema),
    defaultValues: initialData
      ? {
          client_id: initialData.client_id,
          weight_id: initialData.weight_id,
          bag_type_id: initialData.bag_type_id,
          type: initialData.type,
          quantity: initialData.quantity,
          invoice: initialData.invoice ?? "",
        }
      : {
          client_id: "",
          weight_id: "",
          bag_type_id: "",
          type: "IN",
          quantity: 1,
          invoice: "",
        },
  });

  function onSubmit(data: CreateInventoryMovementInput) {
    startTransition(async () => {
      try {
        const payload = {
          ...data,
          invoice: data.invoice?.trim() || null,
        };

        const result = initialData?.id
          ? await updateInventoryMovement(initialData.id, payload)
          : await createInventoryMovement(payload);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(
          initialData ? "Movimentação atualizada!" : "Movimentação registada!",
        );
        form.reset();
        router.refresh();
        if (onSuccess) onSuccess();
      } catch {
        toast.error("Ocorreu um erro. Tente novamente.");
      }
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="client_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cliente</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full" disabled={isPending}>
                    <SelectValue placeholder="Selecionar cliente" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="weight_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Peso (kg)</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={isPending}>
                      <SelectValue placeholder="Selecionar" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {weights.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} kg
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="bag_type_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo de Saca</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={isPending}>
                      <SelectValue placeholder="Selecionar" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {bagTypes.map((bt) => (
                      <SelectItem key={bt.id} value={bt.id}>
                        {bt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full" disabled={isPending}>
                      <SelectValue placeholder="Tipo" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="IN">Entrada</SelectItem>
                    <SelectItem value="OUT">Saída</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="quantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Quantidade</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="0"
                    disabled={isPending}
                    {...field}
                    onChange={(e) =>
                      field.onChange(parseInt(e.target.value, 10) || 0)
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="invoice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                NF / Nota Fiscal{" "}
                <span className="text-muted-foreground text-xs">(opcional)</span>
              </FormLabel>
              <FormControl>
                <Input
                  placeholder="Ex: 001234"
                  disabled={isPending}
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isPending}>
            {isPending
              ? "A guardar..."
              : initialData
                ? "Guardar alterações"
                : "Registar"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
