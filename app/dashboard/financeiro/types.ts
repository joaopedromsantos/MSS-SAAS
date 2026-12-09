export type BillingOrder = {
  id: string;
  client_id: string;
  weight_id: string;
  bag_type_id: string;
  oic: string | null;
  quantity: number;
  order_date: string;
  delivery_date: string | null;
  is_billed: boolean;
  billed_nf: string | null;
  billed_at: string | null;
  email: string | null;
  notes: string | null;
  artwork_urls: string[];
  production_photo_urls: string[];
  production_status: "PENDING" | "COMPLETED";
  client: { id: string; name: string; logo_url: string | null } | null;
  weight: { id: string; name: string } | null;
  bag_type: { id: string; name: string } | null;
};

export type FinanceiroLookup = {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
};
