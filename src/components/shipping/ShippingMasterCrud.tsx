import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Row = { ID: number; code: string; name: string; province?: string; is_active: boolean };
type Props = { title: string; endpoint: string; city?: boolean };

export default function ShippingMasterCrud({ title, endpoint, city = false }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [edit, setEdit] = useState<Row | null>(null);
  const [form, setForm] = useState({ code: "", name: "", province: "", is_active: true });
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const res = await api.get(endpoint); setRows(res.data.data || []); }
    catch (e: any) { setError(e?.response?.data?.message || "Unable to load master data."); }
  }, [endpoint]);
  useEffect(() => { load(); }, [load]);

  const reset = () => { setEdit(null); setForm({ code: "", name: "", province: "", is_active: true }); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    const body = { ...form, code: form.code.trim().toUpperCase(), name: form.name.trim().toUpperCase(), province: form.province.trim().toUpperCase() };
    try {
      if (edit) await api.put(`${endpoint}/${edit.ID}`, body); else await api.post(endpoint, body);
      reset(); await load();
    } catch (e: any) { setError(e?.response?.data?.error || e?.response?.data?.message || "Unable to save master data."); }
  };
  const selectRow = (row: Row) => { setEdit(row); setForm({ code: row.code, name: row.name, province: row.province || "", is_active: row.is_active }); };
  const remove = async (row: Row) => {
    if (!window.confirm(`Delete ${row.code}?`)) return;
    try { await api.delete(`${endpoint}/${row.ID}`); await load(); }
    catch (e: any) { setError(e?.response?.data?.error || e?.response?.data?.message || "Unable to delete master data."); }
  };

  return <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-3">
    <section className="rounded-lg border bg-white p-4 lg:col-span-2">
      <h2 className="mb-4 text-lg font-semibold">{title} List</h2>
      {error && <div role="alert" className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Code</th><th className="p-2">Name</th>{city && <th className="p-2">Province</th>}<th className="p-2">Status</th><th className="p-2">Actions</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.ID} className="border-b"><td className="p-2">{row.code}</td><td className="p-2">{row.name}</td>{city && <td className="p-2">{row.province}</td>}<td className="p-2">{row.is_active ? "Active" : "Inactive"}</td><td className="space-x-2 p-2"><Button size="sm" variant="outline" onClick={() => selectRow(row)}>Edit</Button><Button size="sm" variant="destructive" onClick={() => remove(row)}>Delete</Button></td></tr>)}
        {rows.length === 0 && <tr><td colSpan={city ? 5 : 4} className="p-4 text-center text-muted-foreground">No data available.</td></tr>}</tbody></table></div>
    </section>
    <form onSubmit={submit} className="space-y-3 rounded-lg border bg-white p-4">
      <h2 className="text-lg font-semibold">{edit ? "Edit" : "Add"} {title}</h2>
      <div className="space-y-1"><Label htmlFor="master-code">Code</Label><Input id="master-code" required maxLength={100} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="master-name">Name</Label><Input id="master-name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      {city && <div className="space-y-1"><Label htmlFor="master-province">Province</Label><Input id="master-province" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} /></div>}
      {edit && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Active</label>}
      <div className="flex gap-2"><Button type="submit">{edit ? "Save Changes" : "Add"}</Button>{edit && <Button type="button" variant="outline" onClick={reset}>Cancel</Button>}</div>
    </form>
  </div>;
}
