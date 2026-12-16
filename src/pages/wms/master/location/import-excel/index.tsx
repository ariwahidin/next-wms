import React, { useRef, useState } from "react";
import ExcelJS from "exceljs";
import api from "@/lib/api";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import router from "next/router";
import { ArrowLeft, Download, FileSpreadsheet, Upload, X } from "lucide-react";

interface UploadResponse {
  success: boolean;
  message: string;
  total_rows?: number;
  success_count?: number;
  created_count?: number;
  updated_count?: number;
  failed_count?: number;
  created_locations?: string[];
  updated_locations?: string[];
  errors?: Array<{ row: number; message: string; detail: string }>;
  validation_errors?: Array<{ field: string; message: string; row: number }>;
}

const HEADERS = ["Location Code", "Warehouse Code", "Owner Code", "Is Active", "Is Pickable"];

const LocationExcelUpload: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number) => {
    if (!bytes) return "0 Bytes";
    const units = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${Math.round((bytes / Math.pow(1024, i)) * 100) / 100} ${units[i]}`;
  };

  const downloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Location Template");
    worksheet.columns = [
      { header: HEADERS[0], key: "location_code", width: 22 },
      { header: HEADERS[1], key: "whs_code", width: 20 },
      { header: HEADERS[2], key: "owner_code", width: 20 },
      { header: HEADERS[3], key: "is_active", width: 14 },
      { header: HEADERS[4], key: "is_pickable", width: 16 },
    ];
    const header = worksheet.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } };
    header.alignment = { vertical: "middle", horizontal: "center" };
    worksheet.addRows([
      { location_code: "YM090102", whs_code: "WH01", owner_code: "YUWELL", is_active: true, is_pickable: true },
      { location_code: "YM080105", whs_code: "WH01", owner_code: "YUWELL", is_active: true, is_pickable: false },
      { location_code: "AB060201", whs_code: "WH02", owner_code: "ACME", is_active: false, is_pickable: true },
    ]);
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Location_Upload_Template.xlsx";
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const loadFile = async (selected: File) => {
    if (!selected.name.toLowerCase().endsWith(".xlsx")) {
      alert("Please select an Excel .xlsx file.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      alert("File size exceeds 10MB limit.");
      return;
    }
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await selected.arrayBuffer());
      const worksheet = workbook.worksheets[0];
      if (!worksheet) throw new Error("No worksheet found.");
      const headers: string[] = [];
      worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell) => headers.push(String(cell.value ?? "")));
      const rows: string[][] = [];
      for (let rowNo = 2; rowNo <= Math.min(worksheet.rowCount, 21); rowNo++) {
        const row = worksheet.getRow(rowNo);
        rows.push(headers.map((_, index) => String(row.getCell(index + 1).value ?? "")));
      }
      setFile(selected);
      setPreviewHeaders(headers);
      setPreviewRows(rows);
      setResult(null);
    } catch (error) {
      console.error(error);
      alert("Failed to preview the Excel file. Please check the file format.");
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (selected) void loadFile(selected);
  };

  const clearFile = () => {
    setFile(null);
    setPreviewHeaders([]);
    setPreviewRows([]);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await api.post("/locations/upload-excel", formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(response.data);
      if (response.data.success) {
        setFile(null);
        setPreviewHeaders([]);
        setPreviewRows([]);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    } catch (error: any) {
      setResult(error.response?.data ?? {
        success: false,
        message: "Upload failed. Please try again.",
        errors: [{ row: 0, message: "Network Error", detail: error.message }],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Master Location" subTitle="Import Excel">
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50 p-6">
        <div className="mx-auto max-w-6xl">
          <Button variant="outline" className="mb-5" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>

          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Bulk Upload Locations</h1>
              <p className="mt-1 text-gray-600">Create new locations or update existing locations from Excel.</p>
            </div>
            <Button onClick={downloadTemplate} className="bg-emerald-600 hover:bg-emerald-700">
              <Download className="mr-2 h-4 w-4" /> Download Upload Template
            </Button>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xl">
            <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
              <p className="font-semibold">Upload rules</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Location Code must contain exactly 8 characters using the RRBBLLNN format.</li>
                <li>Warehouse Code and Owner Code must exist in their respective master data.</li>
                <li>Existing Location Code will be updated; a new Location Code will be created.</li>
                <li>Is Active and Is Pickable accept TRUE/FALSE, YES/NO, or 1/0. Blank values default to TRUE.</li>
                <li>Duplicate Location Code values in the same file are rejected. Upload is all-or-nothing.</li>
              </ul>
            </div>

            <div
              className={`rounded-xl border-2 border-dashed p-10 text-center ${isDragging ? "border-emerald-500 bg-emerald-50" : "border-gray-300"}`}
              onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); const dropped = e.dataTransfer.files[0]; if (dropped) void loadFile(dropped); }}
            >
              <input ref={fileInputRef} type="file" accept=".xlsx" onChange={handleFileChange} className="hidden" id="location-file" />
              <label htmlFor="location-file" className="inline-flex cursor-pointer flex-col items-center">
                <FileSpreadsheet className="mb-3 h-12 w-12 text-emerald-600" />
                <span className="font-semibold text-gray-800">Click to select or drag and drop an Excel file</span>
                <span className="mt-1 text-sm text-gray-500">.xlsx, maximum 10MB</span>
              </label>
            </div>

            {file && (
              <div className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <p className="font-semibold text-gray-900">{file.name}</p>
                  <p className="text-sm text-gray-600">{formatFileSize(file.size)}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={clearFile} disabled={loading} aria-label="Clear selected file">
                  <X className="h-5 w-5" />
                </Button>
              </div>
            )}

            {file && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Button onClick={handleUpload} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                  <Upload className="mr-2 h-4 w-4" /> {loading ? "Processing..." : "Upload & Create / Update"}
                </Button>
                <Button variant="outline" onClick={clearFile} disabled={loading}>Clear</Button>
              </div>
            )}

            {previewHeaders.length > 0 && (
              <div className="mt-8">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Data Preview</h2>
                  <span className="text-sm text-gray-500">Showing up to 20 rows</span>
                </div>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-emerald-50"><tr>{previewHeaders.map((h, i) => <th key={i} className="whitespace-nowrap px-4 py-3 text-left font-semibold text-emerald-900">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {previewRows.map((row, i) => <tr key={i}>{previewHeaders.map((_, j) => <td key={j} className="whitespace-nowrap px-4 py-3">{row[j] || "-"}</td>)}</tr>)}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {result && (
              <div className={`mt-8 rounded-xl border p-5 ${result.success ? "border-green-300 bg-green-50" : "border-red-300 bg-red-50"}`}>
                <h2 className={`font-bold ${result.success ? "text-green-900" : "text-red-900"}`}>{result.message}</h2>
                {result.success && (
                  <div className="mt-3 flex flex-wrap gap-5 text-sm">
                    <span>Total: <b>{result.total_rows ?? 0}</b></span>
                    <span>Created: <b>{result.created_count ?? 0}</b></span>
                    <span>Updated: <b>{result.updated_count ?? 0}</b></span>
                  </div>
                )}
                {!!result.validation_errors?.length && (
                  <div className="mt-4 space-y-2 text-sm text-red-800">
                    <p className="font-semibold">Validation errors</p>
                    {result.validation_errors.map((e, i) => <p key={i}>Row {e.row} — {e.field}: {e.message}</p>)}
                  </div>
                )}
                {!!result.errors?.length && (
                  <div className="mt-4 space-y-2 text-sm text-red-800">
                    <p className="font-semibold">Processing errors</p>
                    {result.errors.map((e, i) => <p key={i}>Row {e.row} — {e.message}: {e.detail}</p>)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default LocationExcelUpload;
