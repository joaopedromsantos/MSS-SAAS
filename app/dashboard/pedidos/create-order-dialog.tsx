"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { OrderForm } from "./order-form";

interface CreateOrderDialogProps {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
}

export function CreateOrderDialog({
  clients,
  weights,
  bagTypes,
}: CreateOrderDialogProps) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      // Garante form fresco (sem erros ou valores residuais) na próxima abertura
      setFormKey((k) => k + 1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="w-full md:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Novo Pedido
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Criar Pedido</DialogTitle>
        </DialogHeader>
        <OrderForm
          key={formKey}
          clients={clients}
          weights={weights}
          bagTypes={bagTypes}
        />
      </DialogContent>
    </Dialog>
  );
}
