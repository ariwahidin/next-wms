
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/router";
import api from "@/lib/api";
import Layout from "@/components/layout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const toLocalDateTimeInput = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
};

export default function DeliveryExceptionPage() {
    const router = useRouter();
    const { sj_no } = router.query;

    const sjNo = Array.isArray(sj_no) ? sj_no[0] : sj_no;

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [events, setEvents] = useState<any[]>([]);
    const [failureReason, setFailureReason] = useState("");
    const [failureCode, setFailureCode] = useState("");
    const [failureAt, setFailureAt] = useState("");
    const [deliveryAt, setDeliveryAt] = useState("");
    const [deliveryRecipient, setDeliveryRecipient] = useState("");
    const [deliveryDialogOpen, setDeliveryDialogOpen] = useState(false);
    const [failureDialogOpen, setFailureDialogOpen] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
    const [returnReason, setReturnReason] = useState("");
    const [scanValue, setScanValue] = useState("");
    const [scannedPackageIds, setScannedPackageIds] = useState<number[]>([]);
    const [scanError, setScanError] = useState("");

    const fetchData = async () => {
        try {
            setLoading(true);
            setError("");

            const res = await api.get(`/order/sj/${sjNo}`, {
                withCredentials: true,
            });

            setData(res.data?.data ?? null);
            setDeliveryAt((current) => current || toLocalDateTimeInput());
            if (res.data?.data?.header?.status === "RELEASED") {
                setFailureAt((current) => {
                    if (current) return current;
                    return toLocalDateTimeInput();
                });
            }
            const eventRes = await api.get(`/order/sj/${sjNo}/events`, { withCredentials: true });
            const history = eventRes.data?.data ?? [];
            setEvents(history);
            setScannedPackageIds(Array.from(new Set(history.filter((event: any) => event.event_type === "RETURN_PACKAGE_SCANNED").flatMap((event: any) => {
                try { return JSON.parse(event.package_ids || "[]").map(Number); } catch { return []; }
            }))));
        } catch (err: any) {
            console.error("Error fetching Surat Jalan:", err);
            setError(
                err?.response?.data?.message ||
                "Failed to load Surat Jalan."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!router.isReady || !sjNo) return;

        fetchData();
    }, [router.isReady, sjNo]);

    const action = async (path: string, payload: any = {}, successMessage = "Delivery activity saved.") => {
        setActionBusy(true);
        setNotice(null);
        try {
            await api.patch(
                `/order/sj/${sjNo}/${path}`,
                payload,
                { withCredentials: true }
            );

            await fetchData();
            setNotice({ tone: "success", message: successMessage });
            setDeliveryDialogOpen(false);
            setFailureDialogOpen(false);
        } catch (err: any) {
            console.error(`Error ${path} Surat Jalan:`, err);
            setNotice({ tone: "error", message: err?.response?.data?.message || `Failed to ${path} delivery note.` });
        } finally {
            setActionBusy(false);
        }
    };

    if (loading) {
        return (
            <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Exception"><div className="p-6 text-center">Loading...</div></Layout>
        );
    }

    if (error) {
        return (
            <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Exception"><div className="p-6 text-center text-red-600">{error}</div></Layout>
        );
    }

    if (!data?.header) {
        return (
            <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Exception"><div className="p-6 text-center">Delivery note not found.</div></Layout>
        );
    }

    // Normalisasi data agar tidak ada array null
    const items = Array.isArray(data.items)
        ? data.items.map((item: any) => ({
            ...item,
            packages: Array.isArray(item.packages)
                ? item.packages
                : [],
        }))
        : [];
    const packages = items.flatMap((item: any) => item.packages || []);
    const packageDetails = items.flatMap((item: any) => (item.packages || []).map((pkg: any) => ({ ...pkg, shipment_id: item.shipment_id, outbound_no: item.outbound_no || pkg.outbound_no })));
    const shipmentIDs = Array.from(new Set(items.map((item: any) => String(item.shipment_id || "").trim()).filter(Boolean)));
    const status = String(data.header.status || "").toUpperCase();
    const packageGroups = Array.from(packages.reduce((groups: Map<string, any[]>, pkg: any) => {
        const outboundNo = String(pkg.outbound_no || "");
        const cartonNo = String(pkg.pack_ctn_no || pkg.carton_code || pkg.ID || pkg.id || "");
        const key = `${outboundNo}::${cartonNo}`;
        groups.set(key, [...(groups.get(key) || []), pkg]);
        return groups;
    }, new Map<string, any[]>()).entries()).map(([key, rows]) => ({ key, rows, ids: rows.map((pkg) => Number(pkg.id ?? pkg.ID)) }));
    const scannedSet = new Set(scannedPackageIds);
    const scanPackage = async (event: FormEvent) => {
        event.preventDefault();
        try {
            const res = await api.post(`/order/sj/${sjNo}/return-scan`, { barcode: scanValue }, { withCredentials: true });
            const ids = (res.data?.data?.package_ids || []).map(Number);
            setScannedPackageIds((current) => Array.from(new Set([...current, ...ids])));
            setScanError("");
            setScanValue("");
            const eventRes = await api.get(`/order/sj/${sjNo}/events`, { withCredentials: true });
            setEvents(eventRes.data?.data ?? []);
        } catch (err: any) {
            setScanError(err?.response?.data?.message || "Package scan could not be recorded.");
        }
    };

    return (
        <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Exception Management">
        <main className="mx-auto max-w-5xl p-6">
            <header className="mb-5 rounded-lg border bg-white p-5 shadow-sm">
                <button type="button" onClick={() => router.push(`/wms/outbound/order-spk/edit/${encodeURIComponent(data.header.order_no || "")}?tab=surat-jalan`)} className="mb-3 text-sm font-medium text-blue-700 hover:underline">← Back to Delivery Notes</button>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h1 className="text-xl font-semibold">Delivery Management</h1><p className="mt-1 text-sm text-slate-600">Review shipment details and record the delivery outcome.</p></div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status === "DELIVERED" ? "bg-emerald-100 text-emerald-800" : status === "DELIVERY_FAILED" ? "bg-red-100 text-red-800" : "bg-blue-100 text-blue-800"}`}>{status.replaceAll("_", " ")}</span>
                </div>
                <div className="mt-4 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><span className="text-slate-500">Delivery Note</span><div className="font-semibold">{data.header.sj_no}</div></div>
                    <div><span className="text-slate-500">Work Order</span><div className="font-semibold">{data.header.order_no || "—"}</div></div>
                    <div><span className="text-slate-500">Shipment ID</span><div className="font-semibold">{shipmentIDs.join(", ") || "—"}</div></div>
                    <div><span className="text-slate-500">Driver / Vehicle</span><div className="font-semibold">{data.header.driver || "—"} · {data.header.truck_no || "—"}</div></div>
                </div>
                <div className="mt-3 grid gap-3 rounded-md bg-slate-50 p-3 text-sm sm:grid-cols-2">
                    <div><span className="text-slate-500">Deliver To</span><div className="font-medium">{items.map((item: any) => item.delivery_to_name || item.delivery_to).filter(Boolean).filter((value: string, index: number, all: string[]) => all.indexOf(value) === index).join(", ") || "—"}</div></div>
                    <div><span className="text-slate-500">Packages</span><div className="font-medium">{packages.length} package line(s) across {items.length} DO(s)</div></div>
                </div>
            </header>

            {notice && <div role="status" className={`mb-4 rounded-md border px-4 py-3 text-sm ${notice.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{notice.message}</div>}

            {status === "RELEASED" && <section className="mb-5 rounded-lg border bg-white p-5 shadow-sm print:hidden">
                <h2 className="font-semibold text-slate-900">Record Delivery Outcome</h2>
                <p className="mt-1 text-sm text-slate-600">Choose the result of this delivery attempt. Delivery time can be adjusted to the actual event time.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" onClick={() => setDeliveryDialogOpen(true)} className="rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">Confirm Delivered</button>
                    <button type="button" onClick={() => setFailureDialogOpen(true)} className="rounded-md border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">Record Delivery Failure</button>
                </div>
            </section>}

            {status === "DELIVERED" && <section className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <div className="font-semibold">Delivery confirmed</div>
                <div className="mt-1">Delivered at {data.header.delivered_at ? new Date(data.header.delivered_at).toLocaleString() : "—"} · Received by {data.header.delivery_recipient || "—"}</div>
            </section>}
            {status === "DELIVERY_FAILED" && <section className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <div className="font-semibold">Delivery attempt failed · {data.header.failure_code || "Reason not coded"}</div>
                <div className="mt-1">Occurred at {data.header.failed_at ? new Date(data.header.failed_at).toLocaleString() : "—"}</div>
                {data.header.failure_reason && <p className="mt-2">{data.header.failure_reason}</p>}
            </section>}

            <section className="mb-5 overflow-hidden rounded-lg border bg-white shadow-sm">
                <div className="border-b px-4 py-3"><h2 className="font-semibold">Shipment Details</h2><p className="mt-0.5 text-xs text-slate-500">Shipment IDs and package lines included in this delivery note.</p></div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-2.5">Shipment ID</th><th className="px-4 py-2.5">Outbound No</th><th className="px-4 py-2.5">Item</th><th className="px-4 py-2.5">Carton</th><th className="px-4 py-2.5 text-right">Quantity</th></tr></thead>
                        <tbody className="divide-y">
                            {packageDetails.length ? packageDetails.map((pkg: any, index: number) => <tr key={`${pkg.id ?? pkg.ID}-${index}`}><td className="px-4 py-2.5 font-medium">{pkg.shipment_id || "—"}</td><td className="px-4 py-2.5">{pkg.outbound_no || "—"}</td><td className="px-4 py-2.5"><div className="font-medium">{pkg.item_code || "—"}</div><div className="text-xs text-slate-500">{pkg.product?.item_name || pkg.item_model || ""}</div></td><td className="px-4 py-2.5">{pkg.pack_ctn_no || pkg.carton_code || "—"}</td><td className="px-4 py-2.5 text-right">{pkg.quantity ?? "—"} {pkg.uom || ""}</td></tr>) : <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No package detail available for this delivery note.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </section>

            {data.header.status === "DELIVERY_FAILED" && <section className="mt-6 rounded border bg-white p-4 print:hidden">
                <h2 className="font-semibold">Return Failed Delivery to Warehouse</h2>
                <p className="mt-1 text-sm text-gray-600">Use this step after the driver has physically brought the failed shipment back. Package scanning is optional: scan cartons if convenient, or skip scanning and confirm the full delivery note allocation has returned. Enter the warehouse notes; the goods will then wait for inspection before redelivery.</p>
                <form onSubmit={scanPackage} className="mt-3 flex gap-2">
                    <input autoFocus value={scanValue} onChange={(e) => setScanValue(e.target.value)} className="min-w-0 flex-1 rounded border px-3 py-2" placeholder="Scan returned carton barcode" aria-label="Scan returned carton barcode" />
                    <button className="rounded bg-blue-600 px-4 py-2 text-white">Add Scan</button>
                </form>
                {scanError && <p className="mt-2 text-sm text-red-600">{scanError}</p>}
                <p className="mt-3 text-sm font-medium">Scanned {packageGroups.filter((group) => group.ids.every((id) => scannedSet.has(id))).length} of {packageGroups.length} cartons</p>
                {packageGroups.length > 0 && packageGroups.every((group) => group.ids.every((id) => scannedSet.has(id))) && <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">All expected cartons are matched. Add the return condition below, then confirm warehouse receipt.</p>}
                {packageGroups.some((group) => !group.ids.every((id) => scannedSet.has(id))) && <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">You can continue without scanning. The system will record that package scanning was bypassed and return all packages allocated to this delivery note.</p>}
                <ul className="mt-2 max-h-48 overflow-auto divide-y rounded border">
                    {packageGroups.map((group) => { const complete = group.ids.every((id) => scannedSet.has(id)); const [outboundNo, cartonNo] = group.key.split("::"); return <li key={group.key} className="flex justify-between px-3 py-2 text-sm"><span>{outboundNo}:{cartonNo} · {group.rows.length} item row(s)</span><span className={complete ? "text-emerald-700" : "text-amber-700"}>{complete ? "Scanned" : "Pending"}</span></li>; })}
                </ul>
                <form onSubmit={(e) => { e.preventDefault(); const skipScan = packageGroups.some((group) => !group.ids.every((id) => scannedSet.has(id))); void action("returned", { reason: returnReason, skip_scan: skipScan }, skipScan ? "Warehouse receipt recorded. Package scanning was bypassed and noted in the audit history." : "Warehouse receipt recorded."); }} className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input required minLength={3} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="min-w-0 flex-1 rounded border px-3 py-2" placeholder="Carton condition and warehouse notes" aria-label="Carton condition and warehouse notes" />
                    <button disabled={packageGroups.length === 0 || actionBusy} className="rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">{actionBusy ? "Saving..." : "Confirm Warehouse Receipt"}</button>
                </form>
            </section>}

            {data.header.status === "RETURNED_HOLD" && <section className="mt-6 rounded border border-orange-200 bg-orange-50 p-4 print:hidden">
                <h2 className="font-semibold">Return Inspection</h2>
                <p className="mt-1 text-sm text-gray-700">The returned goods are on hold for inspection. Record the inspection result before approving redelivery. Package allocations stay tied to this delivery note until approval; stock balances are not moved by this step.</p>
                <form onSubmit={(e) => { e.preventDefault(); void action("return-approved", { notes: returnReason }); }} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input required minLength={3} maxLength={1000} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="min-w-0 flex-1 rounded border px-3 py-2" placeholder="Inspection result and approval notes" />
                    <button className="rounded bg-emerald-700 px-4 py-2 text-white">Approve for Redelivery</button>
                </form>
            </section>}

            {events.length > 0 && <details className="mt-6 rounded border bg-white p-4 print:hidden">
                <summary className="cursor-pointer font-semibold">Audit History <span className="ml-1 text-xs font-normal text-slate-500">({events.length} events)</span></summary>
                <ol className="mt-3 space-y-2 text-sm">{events.map((event: any) => <li key={event.id} className="border-l-2 border-slate-300 pl-3"><strong>{event.event_type}</strong> · Recorded {new Date(event.created_at).toLocaleString()}{event.occurred_at ? ` · Occurred ${new Date(event.occurred_at).toLocaleString()}` : ""} · User {event.actor_id}{event.reason ? ` · ${event.reason}` : ""}</li>)}</ol>
            </details>}

            <Dialog open={deliveryDialogOpen} onOpenChange={setDeliveryDialogOpen}>
                <DialogContent className="sm:max-w-md bg-slate-100">
                    <DialogHeader><DialogTitle>Confirm Delivery</DialogTitle><DialogDescription>Record when the shipment was actually delivered and who received it.</DialogDescription></DialogHeader>
                    <form onSubmit={(event) => { event.preventDefault(); void action("delivered", { occurred_at: new Date(deliveryAt).toISOString(), recipient: deliveryRecipient.trim() }, "Delivery confirmed and recorded."); }} className="space-y-4">
                        <label className="block text-sm font-medium">Delivery date and time<input required type="datetime-local" value={deliveryAt} onChange={(event) => setDeliveryAt(event.target.value)} className="mt-1.5 w-full rounded-md border px-3 py-2 font-normal" /></label>
                        <label className="block text-sm font-medium">Received by<input required maxLength={150} value={deliveryRecipient} onChange={(event) => setDeliveryRecipient(event.target.value)} className="mt-1.5 w-full rounded-md border px-3 py-2 font-normal" placeholder="Recipient name" /></label>
                        <DialogFooter><button type="button" onClick={() => setDeliveryDialogOpen(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button disabled={actionBusy} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{actionBusy ? "Saving..." : "Confirm Delivered"}</button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={failureDialogOpen} onOpenChange={setFailureDialogOpen}>
                <DialogContent className="sm:max-w-lg bg-slate-100">
                    <DialogHeader><DialogTitle>Record Delivery Failure</DialogTitle><DialogDescription>Capture the actual failed-at time and a clear reason for follow-up.</DialogDescription></DialogHeader>
                    <form onSubmit={(event) => { event.preventDefault(); void action("failed", { code: failureCode, reason: failureReason.trim(), occurred_at: new Date(failureAt).toISOString() }, "Delivery failure recorded."); }} className="space-y-4">
                        <label className="block text-sm font-medium">Failure reason<select required value={failureCode} onChange={(event) => setFailureCode(event.target.value)} className="mt-1.5 w-full rounded-md border bg-white px-3 py-2 font-normal"><option value="">Select a reason</option><option value="RECIPIENT_UNAVAILABLE">Recipient unavailable</option><option value="ADDRESS_NOT_FOUND">Address not found</option><option value="RECIPIENT_REFUSED">Recipient refused</option><option value="ACCESS_RESTRICTED">Access restricted</option><option value="DELIVERY_DAMAGED">Goods damaged</option><option value="OTHER">Other</option></select></label>
                        <label className="block text-sm font-medium">Failure date and time<input required type="datetime-local" value={failureAt} onChange={(event) => setFailureAt(event.target.value)} className="mt-1.5 w-full rounded-md border px-3 py-2 font-normal" /></label>
                        <label className="block text-sm font-medium">Details<textarea required minLength={3} maxLength={1000} value={failureReason} onChange={(event) => setFailureReason(event.target.value)} className="mt-1.5 min-h-24 w-full rounded-md border px-3 py-2 font-normal" placeholder="Describe what happened" /></label>
                        <DialogFooter><button type="button" onClick={() => setFailureDialogOpen(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button disabled={actionBusy} className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{actionBusy ? "Saving..." : "Record Failure"}</button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

        </main>
        </Layout>
    );
}
