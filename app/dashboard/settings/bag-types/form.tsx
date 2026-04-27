"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";

import { createBagType, updateBagType } from "@/actions/settings";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateBagTypeInput, createBagTypeSchema } from "@/lib/validations";
import { toast } from "sonner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

type BagTypeFormData = CreateBagTypeInput & { id?: string };

interface BagTypeFormProps {
  initialData?: BagTypeFormData | null;
  onSuccess?: () => void;
}

export function BagTypeForm({ initialData, onSuccess }: BagTypeFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<CreateBagTypeInput>({
    resolver: zodResolver(createBagTypeSchema),
    defaultValues: initialData || {
      name: "",
    },
  });

  function onSubmit(data: CreateBagTypeInput) {
    startTransition(async () => {
      try {
        const result = initialData?.id
          ? await updateBagType(initialData.id, data)
          : await createBagType(data);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(initialData ? "Tipo de saca atualizado!" : "Tipo de saca criado!");

        form.reset();
        router.refresh();

        if (onSuccess) onSuccess();
      } catch {
        toast.error("Algo deu errado. Tente novamente.");
      }
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome do Tipo de Saca</FormLabel>
              <FormControl>
                <Input
                  placeholder="ex. P (Pequena), M (Média), G (Grande)"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end space-x-2 pt-4">
          <Button type="submit" disabled={isPending}>
            {isPending
              ? "Salvando..."
              : initialData
                ? "Salvar alterações"
                : "Criar tipo de saca"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
