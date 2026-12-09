"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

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
import { QuantityInput } from "@/components/ui/quantity-input";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

type MovementFormInitialData = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  type: "IN" | "OUT";
  quantity: number;
  invoice: string | null;
  observations: string | null;
  movement_date: string;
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
  const [calendarOpen, setCalendarOpen] = useState(false);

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
          observations: initialData.observations ?? "",
          movement_date: initialData.movement_date,
        }
      : {
          client_id: "",
          weight_id: "",
          bag_type_id: "",
          type: "IN",
          quantity: undefined as unknown as number,
          invoice: "",
          observations: "",
          movement_date: new Date().toISOString(),
        },
  });

  function onSubmit(data: CreateInventoryMovementInput) {
    startTransition(async () => {
      try {
        const payload = {
          ...data,
          invoice: data.invoice?.trim() || null,
          observations: data.observations?.trim() || null,
          movement_date: data.movement_date || new Date().toISOString(),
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

  const movementDateValue = form.watch("movement_date");
  const selectedDate = movementDateValue ? new Date(movementDateValue) : new Date();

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
                  <QuantityInput
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                    disabled={isPending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="movement_date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Data da Movimentação</FormLabel>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      disabled={isPending}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !field.value && "text-muted-foreground",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {field.value
                        ? format(new Date(field.value), "dd/MM/yyyy", { locale: ptBR })
                        : "Selecionar data"}
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        const iso = new Date(
                          date.getFullYear(),
                          date.getMonth(),
                          date.getDate(),
                          12,
                          0,
                          0,
                        ).toISOString();
                        field.onChange(iso);
                      }
                      setCalendarOpen(false);
                    }}
                    locale={ptBR}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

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

        <FormField
          control={form.control}
          name="observations"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Observação{" "}
                <span className="text-muted-foreground text-xs">(opcional)</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Anotações sobre esta movimentação..."
                  disabled={isPending}
                  rows={3}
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
              ? "Salvando..."
              : initialData
                ? "Guardar alterações"
                : "Registar"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
