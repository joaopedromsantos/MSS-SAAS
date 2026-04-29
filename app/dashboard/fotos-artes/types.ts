export type GalleryItem = {
  id: string;
  url: string;
  order_date: string;
  client_name: string;
  weight_name: string;
  bag_type_name: string;
  oic: string | null;
  quantity: number;
};

export type FotosArtesLookup = {
  clients: { id: string; name: string }[];
  weights: { id: string; name: string }[];
  bagTypes: { id: string; name: string }[];
};
