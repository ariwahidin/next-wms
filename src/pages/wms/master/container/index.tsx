import { ChangeEvent, useState } from "react";
import Layout from "@/components/layout";
import MasterCartonForm from "./MasterCartonForm";
import MasterCartonTable from "./MasterCartonTable";
import { Button } from "@/components/ui/button";
import { Download, Search, Upload } from "lucide-react";
import router from "next/router";
import api from "@/lib/api";

export default function Page() {
    const [editData, setEditData] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [quickFilterText, setQuickFilterText] = useState("");

    const handleExport = async () => {
        try {
            setExporting(true);
            const response = await api.get("/master-cartons/export-excel", {
                responseType: "blob",
                withCredentials: true,
            });
            const blob = new Blob([response.data], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "Container_Export.xlsx";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Failed to export containers:", error);
            alert("Failed to export Container data. Please try again.");
        } finally {
            setExporting(false);
        }
    };

    return (
        <Layout title="Master" subTitle="Container">
            <div className="p-4">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    className="h-8 bg-green-500 text-slate-950 hover:bg-green-600"
                                    onClick={() => router.push("/wms/master/container/import-excel")}
                                >
                                    <Upload className="mr-2 h-4 w-4" /> Import Excel
                                </Button>
                                <Button className="h-8" variant="outline" onClick={handleExport} disabled={exporting}>
                                    <Download className="mr-2 h-4 w-4" />
                                    {exporting ? "Exporting..." : "Export Excel"}
                                </Button>
                            </div>
                            <div className="relative h-8 w-full sm:w-64">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Search ..."
                                    value={quickFilterText}
                                    onChange={(event: ChangeEvent<HTMLInputElement>) => setQuickFilterText(event.target.value)}
                                    className="h-full w-full rounded-md border border-input bg-transparent py-1 pl-9 pr-3 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                />
                            </div>
                        </div>
                        <MasterCartonTable setEditData={setEditData} quickFilterText={quickFilterText} />
                    </div>
                    <div className="lg:col-span-1">
                        <MasterCartonForm editData={editData} setEditData={setEditData} />
                    </div>
                </div>
            </div>
        </Layout>
    );
}
