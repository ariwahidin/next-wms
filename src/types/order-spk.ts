export interface HeaderSPK {
  ID: number;
  order_no ?: string;
  order_date: string;
  transporter_code?: string;
  transporter_name?: string;
  order_type?: string;
  origin?: string;
  destination?: string;
  service_moda?: string;
  service_type?: string;
  charge_uom?: string;
  status?: string;
  mode?: "create" | "edit";
  driver?: string;
  driver_phone?: string;
  truck_type?: string;
  truck_size?: string;
  truck_no?: string;
  load_date?: string;
  load_start_time?: string;
  load_end_time?: string;
  arrival_date?: string;
  arrival_start_time?: string;
  arrival_end_time?: string;
  remarks?: string;
}

// export interface MuatanOrderSPK {
//   ID: number;
//   order_id?: number;
//   order_no?: string;
//   outbound_id : number;
//   outbound_no : string;
//   shipment_id? : string;
//   deliv_to? : string;
//   deliv_to_name? : string;
//   deliv_address? : string;
//   deliv_city? : string;
//   total_item?: number;
//   total_qty?: number;
//   qty_koli?: number;
//   vas_koli?: number;
//   total_cbm?: number;
//   mode?: "create" | "edit";
//   remarks?: string;
//   use_vas?: boolean;
//   order_type?: string;
// }


export interface MuatanOrderSPK {
  ID: number;
  order_id?: number;
  order_no?: string;
  outbound_id: number;
  outbound_no: string;
  shipment_id?: string;
  retry_of_order_no?: string;
  deliv_to?: string;
  deliv_to_name?: string;
  deliv_address?: string;
  deliv_city?: string;
  total_item?: number;
  total_qty?: number;
  qty_koli?: number;
  qty_pack?:number;
  qty_sj?:number;
  qty_remaining?:number;
  vas_koli?: number;
  total_cbm?: number;
  mode?: "create" | "edit";
  remarks?: string;
  use_vas?: boolean;
  order_type?: string;

  // Delivery Hub assignment
  delivery_mode?: "DIRECT" | "VIA_HUB";
  delivery_hub_id?: number | null;
  delivery_hub_code?: string;
  delivery_hub_name?: string;
  delivery_hub_address?: string;
  delivery_hub_city?: string;
}

export interface DetailItemFormPropsSPK {
  muatan: MuatanOrderSPK[];
  setMuatan: React.Dispatch<React.SetStateAction<MuatanOrderSPK[]>>;
}

export interface PropsHeaderSPK {
  headerForm: HeaderSPK;
  setHeaderForm: React.Dispatch<React.SetStateAction<HeaderSPK>>;
}

export interface CombinedSPKProps extends DetailItemFormPropsSPK, PropsHeaderSPK { }
