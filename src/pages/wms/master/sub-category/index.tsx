/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import Layout from "@/components/layout";
import api from "@/lib/api";
import Select from "react-select";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ColDef, ModuleRegistry } from "ag-grid-community";
import { Pencil, Trash2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import styles from "@/components/shipping/ShippingMasterCrud.module.css";

ModuleRegistry.registerModules([AllCommunityModule]);
type Category = { code: string; name: string };
type SubCategory = { ID: number; category_code: string; name: string; remarks: string; no?: number };

export default function SubCategoryPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [rows, setRows] = useState<SubCategory[]>([]);
  const [edit, setEdit] = useState<SubCategory | null>(null);
  const [categoryCode, setCategoryCode] = useState("");
  const [name, setName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [quickFilterText, setQuickFilterText] = useState("");
  const load = useCallback(async () => {
    try { const [catRes, subRes] = await Promise.all([api.get("/categories", { withCredentials: true }), api.get("/sub-categories", { withCredentials: true })]); setCategories(catRes.data?.data || []); setRows((subRes.data?.data || []).map((r: SubCategory, i: number) => ({ ...r, no: i + 1 }))); }
    catch (e: any) { setError(e?.response?.data?.error || "Unable to load sub categories."); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const reset = () => { setEdit(null); setCategoryCode(""); setName(""); setRemarks(""); setError(""); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    try { const body = { category_code: categoryCode, name: name.trim(), remarks }; if (edit) await api.put(`/sub-categories/${edit.ID}`, body, { withCredentials: true }); else await api.post("/sub-categories", body, { withCredentials: true }); await load(); reset(); }
    catch (e: any) { setError(e?.response?.data?.error || "Unable to save sub category."); }
  };
  const selectRow = (row: SubCategory) => { setEdit(row); setCategoryCode(row.category_code); setName(row.name); setRemarks(row.remarks || ""); };
  const remove = async (row: SubCategory) => { if (!window.confirm(`Delete ${row.name}?`)) return; try { await api.delete(`/sub-categories/${row.ID}`, { withCredentials: true }); await load(); } catch (e: any) { setError(e?.response?.data?.error || "Unable to delete sub category."); } };
  const columns = useMemo<ColDef<SubCategory>[]>(() => [
    { field: "no", headerName: "No.", maxWidth: 70, sortable: false, filter: false },
    { field: "category_code", headerName: "Category", width: 160 },
    { field: "name", headerName: "Sub Category", width: 220 },
    { field: "remarks", headerName: "Remarks", width: 220 },
    { headerName: "Actions", field: "ID", width: 110, sortable: false, filter: false, cellRenderer: (p: any) => <div className="flex items-center"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => selectRow(p.data)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(p.data)}><Trash2 className="h-4 w-4" /></Button></div> },
  ], []);
  const onSearch = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuickFilterText(e.target.value), []);
  const categoryOptions = categories.map((c) => ({ value: c.code, label: c.code }));
  return <Layout title="Master" subTitle="Sub Category">
    <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
      <div className="md:col-span-2" style={{ width: "100%", minHeight: 510 }}>
        <div className="justify-self-end"><div className={styles.inputWrapper} style={{ marginBottom: "1rem" }}><svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5"/><path d="m11 11 3 3" stroke="currentColor" strokeWidth="1.5"/></svg><input type="text" placeholder="Search ..." value={quickFilterText} onChange={onSearch} aria-label="Search sub categories" /></div></div>
        <AgGridReact rowData={rows} columnDefs={columns} quickFilterText={quickFilterText} pagination paginationPageSize={10} paginationPageSizeSelector={[10, 25, 50]} domLayout="autoHeight" />
      </div>
      <Card className="w-full md:w-[400px]">
        <CardHeader><CardTitle>{edit ? "Edit" : "Add"} Sub Category</CardTitle>{error && <Alert variant="destructive"><AlertCircle className="h-4 w-4"/><AlertTitle>Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}</CardHeader>
        <CardContent><form id="subcategory-form" onSubmit={save} className="grid w-full items-center gap-4">
          <div className="flex flex-col space-y-1.5"><Label htmlFor="subcategory-category">Category</Label><Select inputId="subcategory-category" options={categoryOptions} value={categoryOptions.find((o) => o.value === categoryCode) ?? null} onChange={(o) => setCategoryCode(o?.value ?? "")} placeholder="Select category" /></div>
          <div className="flex flex-col space-y-1.5"><Label htmlFor="subcategory-name">Sub Category Name</Label><Input id="subcategory-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="flex flex-col space-y-1.5"><Label htmlFor="subcategory-remarks">Remarks</Label><Input id="subcategory-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} /></div>
        </form></CardContent>
        <CardFooter className="flex justify-between"><Button variant="outline" type="button" onClick={reset}>Cancel</Button><Button type="submit" form="subcategory-form">{edit ? "Update" : "Add"}</Button></CardFooter>
      </Card>
    </div>
  </Layout>;
}
