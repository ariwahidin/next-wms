/* eslint-disable @typescript-eslint/no-explicit-any */
import LocationTable from "./LocationTable";
import LocationForm from "./LocationForm";
import { useState } from "react";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Plus, Upload, Download } from "lucide-react";
import router from "next/router";
import api from "@/lib/api";

export default function Page() {
  const [editData, setEditData] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleAdd = () => { setEditData(null); setIsOpen(true); };
  const handleEdit = (data: any) => { setEditData(data); setIsOpen(true); };
  const handleClose = () => { setIsOpen(false); setEditData(null); };

  const handleExport = async () => {
    try {
      setExporting(true);
      const response = await api.get("/locations/export-excel", {
        responseType: "blob",
        withCredentials: true,
      });
      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Location_Export.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export locations:", error);
      alert("Failed to export Location data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout title="Master" subTitle="Location">
      <div className="p-6 space-y-6">
        <div className="col-span-2">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Button className="h-8" onClick={handleAdd}>
              <Plus className="mr-2 h-4 w-4" /> Add Location
            </Button>
            <Button
              className="h-8 bg-green-500 text-slate-950 hover:bg-green-600"
              onClick={() => router.push("/wms/master/location/import-excel")}
            >
              <Upload className="mr-2 h-4 w-4" /> Import Excel
            </Button>
            <Button className="h-8" variant="outline" onClick={handleExport} disabled={exporting}>
              <Download className="mr-2 h-4 w-4" />
              {exporting ? "Exporting..." : "Export Excel"}
            </Button>
          </div>

          <LocationTable setEditData={handleEdit} />

          {isOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="fixed inset-0 bg-black/50" onClick={handleClose} />
              <div className="relative z-50 w-full max-w-4xl">
                <LocationForm editData={editData} setEditData={setEditData} onClose={handleClose} />
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
