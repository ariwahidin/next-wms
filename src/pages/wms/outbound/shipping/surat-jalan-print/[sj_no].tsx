import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import api from "@/lib/api";
import { printDocument } from "@/lib/print";
import SuratJalanPrint from "@/components/shipping/SuratJalanPrint";

export default function SuratJalanPrintTab() {
  const router = useRouter();
  const sjNo = Array.isArray(router.query.sj_no) ? router.query.sj_no[0] : router.query.sj_no;
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (!router.isReady || !sjNo) return;
    let active = true;
    api.get(`/order/sj/${encodeURIComponent(sjNo)}`, { withCredentials: true })
      .then((res) => { if (active) setData(res.data?.data ?? null); })
      .catch((err: any) => { if (active) setError(err?.response?.data?.message || "Failed to load delivery note."); });
    return () => { active = false; };
  }, [router.isReady, sjNo]);

  useEffect(() => {
    if (!data?.header || !sjNo || started.current) return;
    started.current = true;
    const timer = window.setTimeout(() => {
      void printDocument({ documentType: "SURAT_JALAN", documentNo: sjNo, module: "OUTBOUND", printMethod: "BROWSER", printFormat: "PDF", copyCount: 1 })
        .then(() => window.setTimeout(() => window.close(), 250))
        .catch((err: any) => setError(err?.message || "Failed to start printing."));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [data, sjNo]);

  if (error) return <main className="p-8 text-center text-red-700">{error}</main>;
  if (!data?.header) return <main className="p-8 text-center">Preparing delivery note for printing...</main>;
  const items = Array.isArray(data.items) ? data.items.map((item: any) => ({ ...item, packages: Array.isArray(item.packages) ? item.packages : [] })) : [];

  return <>
    <Head><title>Print Delivery Note {data.header.sj_no}</title></Head>
    <main className="mx-auto max-w-5xl p-6">
      <div className="mb-4 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 print:hidden">The delivery note is opening in the browser print dialog. This tab is separate from the WMS workspace.</div>
      <SuratJalanPrint autoPrint={false} header={data.header} items={items} />
    </main>
  </>;
}
