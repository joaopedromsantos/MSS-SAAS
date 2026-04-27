"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";

import { createWeight, updateWeight } from "@/actions/settings";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateWeightInput, createWeightSchema } from "@/lib/validations";
import { toast } from "sonner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

type WeightFormData = CreateWeightInput & { id?: string };

interface WeightFormProps {
  initialData?: WeightFormData | null;
  onSuccess?: () => void;
}

export function WeightForm({ initialData, onSuccess }: WeightFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<CreateWeightInput>({
    resolver: zodResolver(createWeightSchema),
    defaultValues: initialData || {
      name: "",
    },
  });

  function onSubmit(data: CreateWeightInput) {
    startTransition(async () => {
      try {
        const result = initialData?.id
          ? await updateWeight(initialData.id, data)
          : await createWeight(data);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(initialData ? "Peso atualizado!" : "Peso criado!");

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
              <FormLabel>Peso (kg)</FormLabel>
              <FormControl>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="ex. 30, 60, 12"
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
                : "Criar peso"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
