/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ColDef, ModuleRegistry } from "ag-grid-community";
import { Pencil, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import styles from "./ShippingMasterCrud.module.css";

ModuleRegistry.registerModules([AllCommunityModule]);
type Row = { ID: number; code: string; name: string; province?: string; is_active: boolean; no?: number };
type Props = { title: string; endpoint: string; city?: boolean };

export default function ShippingMasterCrud({ title, endpoint, city = false }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Row | null>(null);
  const [form, setForm] = useState({ code: "", name: "", province: "", is_active: true });
  const [error, setError] = useState("");
  const [quickFilterText, setQuickFilterText] = useState("");
  const load = useCallback(async () => {
    try { const res = await api.get(endpoint, { withCredentials: true }); setRows((res.data.data || []).map((r: Row, i: number) => ({ ...r, no: i + 1 }))); }
    catch (e: any) { setError(e?.response?.data?.message || "Unable to load master data."); }
  }, [endpoint]);
  useEffect(() => { load(); }, [load]);
  const reset = () => { setEdit(null); setForm({ code: "", name: "", province: "", is_active: true }); setError(""); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    const body = { ...form, code: form.code.trim().toUpperCase(), name: form.name.trim().toUpperCase(), province: form.province.trim().toUpperCase() };
    try { if (edit) await api.put(`${endpoint}/${edit.ID}`, body); else await api.post(endpoint, body); reset(); await load(); }
    catch (e: any) { setError(e?.response?.data?.error || e?.response?.data?.message || "Unable to save master data."); }
  };
  const selectRow = (row: Row) => { setEdit(row); setForm({ code: row.code, name: row.name, province: row.province || "", is_active: row.is_active }); };
  const remove = async (row: Row) => {
    if (!window.confirm(`Delete ${row.code}?`)) return;
    try { await api.delete(`${endpoint}/${row.ID}`, { withCredentials: true }); await load(); }
    catch (e: any) { setError(e?.response?.data?.error || e?.response?.data?.message || "Unable to delete master data."); }
  };
  const columns = useMemo<ColDef<Row>[]>(() => [
    { field: "no", headerName: "No.", maxWidth: 70, sortable: false, filter: false },
    { field: "code", headerName: "Code", width: 140 },
    { field: "name", headerName: "Name", width: 220 },
    ...(city ? [{ field: "province", headerName: "Province", width: 180 } as ColDef<Row>] : []),
    { field: "is_active", headerName: "Status", width: 110, valueFormatter: (p) => p.value ? "Active" : "Inactive" },
    { headerName: "Actions", field: "ID", width: 110, sortable: false, filter: false, cellRenderer: (p: any) => <div className="flex items-center"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => selectRow(p.data)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(p.data)}><Trash2 className="h-4 w-4" /></Button></div> },
  ], [city]);
  const onSearch = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuickFilterText(e.target.value), []);

  return <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
    <div className="md:col-span-2" style={{ width: "100%", minHeight: 510 }}>
      <div className="justify-self-end"><div className={styles.inputWrapper} style={{ marginBottom: "1rem" }}>
        <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5"/><path d="m11 11 3 3" stroke="currentColor" strokeWidth="1.5"/></svg>
        <input type="text" placeholder="Search ..." value={quickFilterText} onChange={onSearch} aria-label={`Search ${title}`} />
      </div></div>
      <AgGridReact rowData={rows} columnDefs={columns} quickFilterText={quickFilterText} pagination paginationPageSize={10} paginationPageSizeSelector={[10, 25, 50]} domLayout="autoHeight" />
    </div>
    <Card className="w-full md:w-[400px]">
      <CardHeader><CardTitle>{edit ? "Edit" : "Add"} {title}</CardTitle>{error && <Alert variant="destructive"><AlertCircle className="h-4 w-4"/><AlertTitle>Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}</CardHeader>
      <CardContent><form id="shipping-master-form" onSubmit={submit} className="grid w-full items-center gap-4">
        <div className="flex flex-col space-y-1.5"><Label htmlFor="master-code">Code</Label><Input id="master-code" required maxLength={100} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}/></div>
        <div className="flex flex-col space-y-1.5"><Label htmlFor="master-name">Name</Label><Input id="master-name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.toUpperCase() })}/></div>
        {city && <div className="flex flex-col space-y-1.5"><Label htmlFor="master-province">Province</Label><Input id="master-province" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value.toUpperCase() })}/></div>}
        {edit && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/>Active</label>}
      </form></CardContent>
      <CardFooter className="flex justify-between"><Button variant="outline" type="button" onClick={reset}>Cancel</Button><Button type="submit" form="shipping-master-form">{edit ? "Update" : "Add"}</Button></CardFooter>
    </Card>
  </div>;
}
