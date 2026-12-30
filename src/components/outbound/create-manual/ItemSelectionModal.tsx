/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X, RefreshCw } from "lucide-react";
import { Product } from "@/types/item";
import api from "@/lib/api";

type TabKey = "product" | "actual-inventory";
type InventoryRow = {
  location: string;
  item_id: number;
  item_code: string;
  item_name: string;
  barcode: string;
  category: string;
  group: string;
  qa_status: string;
  division_code: string;
  uom: string;
  rec_date: string;
  prod_date: string;
  exp_date: string;
  lot_number: string;
  total_qty_available: number;
  total_qty_onhand: number;
  total_qty_allocated: number;
  inventory_count: number;
};
type InventorySelection = InventoryRow & { selected_qty: number };
type ApplyPayload =
  | { source: "product"; items: Product[] }
  | { source: "actual_inventory"; items: InventorySelection[] };

interface ItemSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  products?: Product[];
  onApply?: (payload: ApplyPayload) => void;
  selectedItems?: any[];
  mode?: "create" | "edit";
}

// Grouping identity follows the columns visible in the Actual Inventory table.
const rowKey = (item: InventoryRow) => [
  item.item_code, item.item_name, item.division_code, item.location,
  item.lot_number, item.qa_status, item.uom,
].map((value) => String(value ?? "").trim()).join("|");

const groupInventoryRows = (rows: InventoryRow[]): InventoryRow[] => {
  const grouped = new Map<string, InventoryRow>();
  for (const row of rows) {
    const key = rowKey(row);
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...row,
        total_qty_available: Number(row.total_qty_available) || 0,
        total_qty_onhand: Number(row.total_qty_onhand) || 0,
        total_qty_allocated: Number(row.total_qty_allocated) || 0,
        inventory_count: Number(row.inventory_count) || 0,
      });
    } else {
      existing.total_qty_available += Number(row.total_qty_available) || 0;
      existing.total_qty_onhand += Number(row.total_qty_onhand) || 0;
      existing.total_qty_allocated += Number(row.total_qty_allocated) || 0;
      existing.inventory_count += Number(row.inventory_count) || 0;
    }
  }
  return Array.from(grouped.values());
};

const ItemSelectionModal = ({
  isOpen,
  onClose,
  products = [],
  onApply,
  selectedItems = [],
  mode = "create",
}: ItemSelectionModalProps) => {
  const [activeTab, setActiveTab] = useState<TabKey>("product");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [inventoryRows, setInventoryRows] = useState<InventoryRow[]>([]);
  const [inventoryQty, setInventoryQty] = useState<Record<string, number>>({});
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [inventoryLoaded, setInventoryLoaded] = useState(false);
  const [inventoryError, setInventoryError] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setActiveTab("product");
    setSearchTerm("");
    setInventoryLoaded(false);
    setInventoryRows([]);
    setInventoryError("");
    setLoadingProducts(false);

    // Sinkronkan pilihan Product dari muatan yang sudah ada.
    // Ini membuat checkbox tetap tercentang ketika modal dibuka kembali.
    setSelectedProductIds(
      selectedItems
        .filter((item) => item.source !== "actual_inventory" && item.inventory_source !== "actual_inventory")
        .map((item) => Number(item.item_id))
        .filter((id) => Number.isFinite(id) && id > 0)
    );

    // Actual Inventory akan disinkronkan setelah data grouped selesai di-fetch.
    setInventoryQty({});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !inventoryLoaded) return;

    const nextQty: Record<string, number> = {};
    inventoryRows.forEach((row) => {
      const existing = selectedItems.find((item) =>
        (item.source === "actual_inventory" || item.inventory_source === "actual_inventory") &&
        String(item.item_code || "").trim() === String(row.item_code || "").trim() &&
        String(item.item_name || "").trim() === String(row.item_name || "").trim() &&
        String(item.division_code || "").trim() === String(row.division_code || "").trim() &&
        String(item.location || "").trim() === String(row.location || "").trim() &&
        String(item.lot_number || "").trim() === String(row.lot_number || "").trim() &&
        String(item.qa_status || "").trim() === String(row.qa_status || "").trim() &&
        String(item.uom || "").trim() === String(row.uom || "").trim()
      );
      if (existing) nextQty[rowKey(row)] = Number(existing.quantity) || 0;
    });
    setInventoryQty(nextQty);
  }, [isOpen, inventoryLoaded, inventoryRows, selectedItems]);

  const fetchInventory = async (force = false) => {
    if (loadingInventory || (inventoryLoaded && !force)) return;
    setLoadingInventory(true);
    setInventoryError("");
    try {
      const response = await api.get("/inventory/available/grouped", {
        withCredentials: true,
      });
      if (!response?.data?.success) {
        throw new Error(response?.data?.message || "Failed to retrieve inventory");
      }
      const rows: InventoryRow[] = response.data.data || [];
      setInventoryRows(groupInventoryRows(rows.filter((row) => Number(row.total_qty_available) > 0)));
      setInventoryLoaded(true);
    } catch (error: any) {
      setInventoryError(
        error?.response?.data?.message || error?.message || "Failed to load actual inventory"
      );
    } finally {
      setLoadingInventory(false);
    }
  };

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setSearchTerm("");
    if (tab === "actual-inventory") fetchInventory();
  };

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return products;
    return products.filter((item) =>
      [item.item_code, item.item_name, item.barcode]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [products, searchTerm]);

  const filteredInventory = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return inventoryRows;
    return inventoryRows.filter((item) =>
      [item.item_code, item.item_name, item.barcode, item.division_code,
        item.location, item.lot_number, item.qa_status]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [inventoryRows, searchTerm]);

  const toggleProduct = (id: number, checked: boolean) => {
    setSelectedProductIds((prev) => {
      if (mode === "edit") return checked ? [id] : [];
      return checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id);
    });
  };

  const toggleInventory = (row: InventoryRow, checked: boolean) => {
    const key = rowKey(row);
    setInventoryQty((prev) => {
      const next = { ...prev };
      if (checked) next[key] = Number(row.total_qty_available);
      else delete next[key];
      return next;
    });
  };

  const updateInventoryQty = (row: InventoryRow, value: string) => {
    const key = rowKey(row);
    const qty = value === "" ? 0 : Number(value);
    setInventoryQty((prev) => ({ ...prev, [key]: Number.isFinite(qty) ? qty : 0 }));
  };

  const selectedInventory = useMemo(() => inventoryRows
    .filter((row) => Object.prototype.hasOwnProperty.call(inventoryQty, rowKey(row)))
    .map((row) => ({ ...row, selected_qty: inventoryQty[rowKey(row)] })), [inventoryRows, inventoryQty]);

  const selectedInventoryValid = selectedInventory.every((row) =>
    Number.isFinite(row.selected_qty) && row.selected_qty > 0 &&
    row.selected_qty <= Number(row.total_qty_available)
  );

  const handleApply = () => {
    if (activeTab === "product") {
      const currentIds = selectedItems.map((item) => Number(item.item_id));
      const newItems = selectedProductIds
        .filter((id) => mode === "edit" || !currentIds.includes(Number(id)))
        .map((id) => products.find((item) => Number(item.ID) === Number(id)))
        .filter(Boolean) as Product[];
      onApply?.({ source: "product", items: newItems });
    } else {
      if (!selectedInventory.length || !selectedInventoryValid) return;
      onApply?.({ source: "actual_inventory", items: selectedInventory });
    }
    onClose();
  };

  const handleCancel = () => {
    setSearchTerm("");
    onClose();
  };

  if (!isOpen) return null;
  const selectedCount = activeTab === "product" ? selectedProductIds.length : selectedInventory.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onKeyDown={(e) => { if (e.key === "Escape") handleCancel(); }}>
      <div className="mx-4 flex max-h-[90vh] w-full max-w-7xl flex-col rounded-lg bg-white shadow-lg">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-semibold">{mode === "edit" ? "Edit Item Selection" : "Select Items"}</h2>
          <Button variant="ghost" size="sm" onClick={handleCancel}><X size={16} /></Button>
        </div>

        <div className="flex gap-2 border-b px-4 pt-3">
          <button type="button" onClick={() => handleTabChange("product")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${activeTab === "product" ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500"}`}>
            Product
          </button>
          <button type="button" onClick={() => handleTabChange("actual-inventory")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${activeTab === "actual-inventory" ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500"}`}>
            Actual Inventory
          </button>
        </div>

        <div className="flex items-center gap-2 border-b p-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input className="pl-10" autoFocus placeholder={activeTab === "product" ? "Search item code, item name, or barcode..." : "Search SKU, item name, barcode, division, location, lot..."}
              value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          {activeTab === "actual-inventory" && (
            <Button type="button" variant="outline" disabled={loadingInventory} onClick={() => fetchInventory(true)}>
              <RefreshCw size={14} className={`mr-2 ${loadingInventory ? "animate-spin" : ""}`} /> Refresh
            </Button>
          )}
        </div>

        <div className="flex-1 overflow-auto p-4">
          {activeTab === "product" ? (
            <>
              {loadingProducts ? <p className="py-8 text-center text-gray-500">Loading products...</p> : (
                <table className="w-full border text-xs">
                  <thead className="sticky top-0 bg-gray-100"><tr>
                    <th className="w-10 border p-2">#</th><th className="border p-2">Item Code</th><th className="border p-2">Item Name</th><th className="border p-2">UoM</th><th className="border p-2">SN</th><th className="border p-2">Adaptor</th><th className="border p-2">Warranty</th><th className="border p-2">Manual Book</th><th className="border p-2">Group</th><th className="border p-2">Category</th>
                  </tr></thead>
                  <tbody>{filteredProducts.map((item, index) => {
                    const checked = selectedProductIds.includes(Number(item.ID));
                    return <tr key={item.ID} onClick={() => toggleProduct(Number(item.ID), !checked)} className={`cursor-pointer hover:bg-gray-50 ${checked ? "bg-blue-50" : ""}`}>
                      <td className="border p-2 text-center"><input type={mode === "edit" ? "radio" : "checkbox"} checked={checked} readOnly /></td>
                      <td className="border p-2 font-medium">{item.item_code}</td><td className="border p-2">{item.item_name}</td><td className="border p-2 text-center">{item.uom}</td><td className="border p-2 text-center">{item.has_serial}</td><td className="border p-2 text-center">{item.has_adaptor}</td><td className="border p-2 text-center">{item.has_waranty}</td><td className="border p-2 text-center">{item.manual_book}</td><td className="border p-2">{item.group}</td><td className="border p-2">{item.category}</td>
                    </tr>;
                  })}</tbody>
                </table>
              )}
              {!loadingProducts && filteredProducts.length === 0 && <p className="py-8 text-center text-gray-500">No products found.</p>}
            </>
          ) : (
            <>
              {loadingInventory && <p className="py-8 text-center text-gray-500">Loading actual inventory...</p>}
              {!loadingInventory && inventoryError && <div className="py-8 text-center text-sm text-red-600">{inventoryError}</div>}
              {!loadingInventory && !inventoryError && inventoryLoaded && (
                <table className="w-full border text-xs">
                  <thead className="sticky top-0 bg-gray-100"><tr>
                    <th className="border p-2">Select</th><th className="border p-2">SKU</th><th className="border p-2">Item Name</th><th className="border p-2">Division</th><th className="border p-2">Location</th><th className="border p-2">Lot</th><th className="border p-2">QA</th><th className="border p-2">UoM</th><th className="border p-2">Available</th><th className="border p-2">Take Qty</th><th className="border p-2">Action</th>
                  </tr></thead>
                  <tbody>{filteredInventory.map((row, index) => {
                    const key = rowKey(row);
                    const checked = Object.prototype.hasOwnProperty.call(inventoryQty, key);
                    const qty = inventoryQty[key] ?? 0;
                    return <tr key={key} className={checked ? "bg-blue-50" : "hover:bg-gray-50"}>
                      <td className="border p-2 text-center"><input type="checkbox" checked={checked} onChange={(e) => toggleInventory(row, e.target.checked)} /></td>
                      <td className="border p-2 font-medium">{row.item_code}</td><td className="border p-2">{row.item_name}</td><td className="border p-2">{row.division_code || "-"}</td><td className="border p-2">{row.location || "-"}</td><td className="border p-2">{row.lot_number || "-"}</td><td className="border p-2">{row.qa_status || "-"}</td><td className="border p-2">{row.uom}</td><td className="border p-2 text-right font-semibold">{Number(row.total_qty_available).toLocaleString()}</td>
                      <td className="border p-2"><Input type="number" min="0" max={row.total_qty_available} step="any" disabled={!checked} value={checked ? qty : ""} onChange={(e) => updateInventoryQty(row, e.target.value)} className="h-8 min-w-20 text-right" /></td>
                      <td className="whitespace-nowrap border p-2 text-center"><Button type="button" size="sm" variant="outline" disabled={!checked} onClick={() => updateInventoryQty(row, String(row.total_qty_available))}>Full Qty</Button><Button type="button" size="sm" variant="ghost" disabled={!checked} onClick={() => updateInventoryQty(row, "0")}>Clear</Button></td>
                    </tr>;
                  })}</tbody>
                </table>
              )}
              {!loadingInventory && !inventoryError && inventoryLoaded && filteredInventory.length === 0 && <p className="py-8 text-center text-gray-500">No available inventory found.</p>}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t bg-gray-50 p-4">
          <div className="text-sm text-gray-600">{selectedCount} {activeTab === "product" ? "product" : "inventory row"}{selectedCount === 1 ? "" : "s"} selected
            {activeTab === "actual-inventory" && selectedInventory.length > 0 && <span className="ml-2">· Total: {selectedInventory.reduce((sum, row) => sum + (Number(row.selected_qty) || 0), 0).toLocaleString()}</span>}
          </div>
          <div className="flex gap-2"><Button variant="outline" onClick={handleCancel}>Cancel</Button><Button onClick={handleApply} disabled={selectedCount === 0 || (activeTab === "actual-inventory" && !selectedInventoryValid)}>Apply ({selectedCount})</Button></div>
        </div>
      </div>
    </div>
  );
};

export default ItemSelectionModal;
