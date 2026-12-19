import api from "@/lib/api";
import type { ItemPackaging, ItemCodeOption } from "@/types/itemPackaging";

interface ApiResponse<T> {
  data: T;
  meta?: { total: number; page: number; limit: number; total_pages: number };
  message?: string;
}

export const itemPackagingAPI = {
  async getAll(page = 1, limit = 10, search = ""): Promise<ApiResponse<ItemPackaging[]>> {
    const { data } = await api.get("/product/item-packaging", { params: { page, limit, search } });
    return data;
  },
  async getById(id: number): Promise<ApiResponse<ItemPackaging>> {
    const { data } = await api.get(`/product/item-packaging/${id}`);
    return data;
  },
  async getItemCodeOptions(): Promise<ApiResponse<ItemCodeOption[]>> {
    const { data } = await api.get("/product/item-packaging/item-codes");
    return data;
  },
  async create(payload: Partial<ItemPackaging>): Promise<ApiResponse<ItemPackaging>> {
    const { data } = await api.post("/product/item-packaging", payload);
    return data;
  },
  async update(id: number, payload: Partial<ItemPackaging>): Promise<ApiResponse<ItemPackaging>> {
    const { data } = await api.put(`/product/item-packaging/${id}`, payload);
    return data;
  },
  async delete(id: number): Promise<ApiResponse<null>> {
    const { data } = await api.delete(`/product/item-packaging/${id}`);
    return data;
  },
};
