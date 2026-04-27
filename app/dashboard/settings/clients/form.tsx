"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";

import { createClient, updateClient } from "@/actions/clients";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CreateClientInput, createClientSchema } from "@/lib/validations";
import { toast } from "sonner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

type ClientFormData = CreateClientInput & { id?: string };

interface ClientFormProps {
  initialData?: ClientFormData | null;
  onSuccess?: () => void;
}

export function ClientForm({ initialData, onSuccess }: ClientFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // 1. Inicializa o formulário com os valores (vazio ou dados para edição)
  const form = useForm<CreateClientInput>({
    resolver: zodResolver(createClientSchema),
    defaultValues: initialData || {
      name: "",
    },
  });

  // 2. Função disparada ao dar Submit
  function onSubmit(data: CreateClientInput) {
    startTransition(async () => {
      try {
        // Se tem ID, é Update. Se não, é Create.
        const result = initialData?.id
          ? await updateClient(initialData.id, data)
          : await createClient(data);

        if (result?.error) {
          toast.error(result.error);
          return;
        }

        toast.success(initialData ? "Client updated!" : "Client created!");

        form.reset();
        router.refresh();

        if (onSuccess) onSuccess();
      } catch {
        toast.error("Something went wrong. Please try again.");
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
              <FormLabel>Company / Client Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Fazenda Primavera"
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
              ? "Saving..."
              : initialData
                ? "Save changes"
                : "Create client"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
