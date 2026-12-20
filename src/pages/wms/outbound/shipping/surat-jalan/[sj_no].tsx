"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import api from "@/lib/api";
import SuratJalanPrint from "@/components/shipping/SuratJalanPrint";
import Layout from "@/components/layout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function SuratJalanPrintPage() {
  const router = useRouter();
  const rawSJNo = router.query.sj_no;
  const sjNo = Array.isArray(rawSJNo) ? rawSJNo[0] : rawSJNo;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
  const [releaseBusy, setReleaseBusy] = useState(false);
  const [releaseError, setReleaseError] = useState("");

  useEffect(() => {
    if (!router.isReady || !sjNo) return;
    api.get(`/order/sj/${sjNo}`, { withCredentials: true })
      .then((res) => setData(res.data?.data ?? null))
      .catch((err: any) => setError(err?.response?.data?.message || "Failed to load delivery note."))
      .finally(() => setLoading(false));
  }, [router.isReady, sjNo]);

  const handlePrint = async () => {
    const printUrl = `/wms/outbound/shipping/surat-jalan-print/${encodeURIComponent(sjNo || "")}`;
    const printWindow = window.open(printUrl, "_blank");
    if (!printWindow) alert("The print tab was blocked. Allow pop-ups for this site and try again.");
  };

  const handleRelease = async () => {
    setReleaseBusy(true);
    setReleaseError("");
    try {
      const response = await api.patch(`/order/sj/${encodeURIComponent(sjNo || "")}/release`, {}, { withCredentials: true });
      if (response.data?.success !== true) {
        setReleaseError(response.data?.message || "The delivery note could not be released.");
        return;
      }
      setData((current: any) => current ? { ...current, header: { ...current.header, status: "RELEASED" } } : current);
      setReleaseDialogOpen(false);
    } catch (err: any) {
      setReleaseError(err?.response?.data?.message || "Failed to release delivery note.");
    } finally {
      setReleaseBusy(false);
    }
  };

  if (loading) return <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Note"><div className="p-6 text-center">Loading delivery note...</div></Layout>;
  if (error) return <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Note"><div className="p-6 text-center text-red-600">{error}</div></Layout>;
  if (!data?.header) return <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Note"><div className="p-6 text-center">Delivery note not found.</div></Layout>;

  const items = Array.isArray(data.items) ? data.items.map((item: any) => ({ ...item, packages: Array.isArray(item.packages) ? item.packages : [] })) : [];
  const status = String(data.header.status || "").toUpperCase();
  const hasDeliveryActivity = ["RELEASED", "DELIVERY_FAILED", "RETURNED_HOLD", "RETURNED"].includes(status);

  return (
    <Layout title="Outbound" titleLink="/wms/outbound/data" subTitle="Delivery Note">
    <main className="mx-auto max-w-5xl p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <button type="button" onClick={() => router.push(`/wms/outbound/order-spk/edit/${encodeURIComponent(data.header.order_no)}?tab=surat-jalan`)} className="mb-2 inline-flex items-center gap-1 rounded px-1 py-1 text-sm font-medium text-blue-700 hover:bg-blue-50">
            <span aria-hidden="true">←</span> Back to Delivery Note
          </button>
          <h1 className="text-xl font-semibold">Delivery Note {data.header.sj_no}</h1>
          <p className="mt-1 text-sm text-slate-600">Status: {data.header.status}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasDeliveryActivity && <button type="button" onClick={() => router.push(`/wms/outbound/shipping/delivery-exception/${encodeURIComponent(data.header.sj_no)}`)} className="rounded border border-amber-300 px-4 py-2 font-medium text-amber-800 hover:bg-amber-50">Manage Delivery Exception</button>}
          {status === "DRAFT" && <button type="button" onClick={() => { setReleaseError(""); setReleaseDialogOpen(true); }} className="rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">Release</button>}
          <button type="button" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700" onClick={() => void handlePrint()}>Print Delivery Notes</button>
        </div>
      </div>
      {status === "DELIVERY_FAILED" && <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">Delivery failure and return processing are managed on the Delivery Exception Management page.</div>}
      {status === "RETURNED_HOLD" && <div className="mb-4 rounded border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">Warehouse inspection is pending. Open Delivery Exception Management to continue.</div>}
      <SuratJalanPrint autoPrint={false} header={data.header} items={items} />
      <Dialog open={releaseDialogOpen} onOpenChange={(open) => { if (!releaseBusy) setReleaseDialogOpen(open); }}>
        <DialogContent className="bg-slate-100 sm:max-w-md">
          <DialogHeader><DialogTitle>Release Delivery Note?</DialogTitle><DialogDescription>Only release this delivery note after the associated Work Order has been marked Loaded.</DialogDescription></DialogHeader>
          {releaseError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{releaseError}</div>}
          <DialogFooter>
            <button type="button" disabled={releaseBusy} onClick={() => setReleaseDialogOpen(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button>
            <button type="button" disabled={releaseBusy} onClick={() => void handleRelease()} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{releaseBusy ? "Releasing..." : "Confirm Release"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
    </Layout>
  );
}
