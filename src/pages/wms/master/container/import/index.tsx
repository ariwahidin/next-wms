
import { useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Upload,
  Download,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  FileCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import Layout from "@/components/layout";

interface ImportError {
  row: number;
  message: string;
}

interface ImportResult {
  success: number;
  skipped: number;
  failed: number;
  errors: ImportError[];
}

interface UploadResponse {
  success: boolean;
  message: string;
  data?: ImportResult;
}

export default function MasterCartonImportPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const resetForm = () => {
    setFile(null);
    setResult(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (selectedFile?: File) => {
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".xlsx")) {
      alert("File harus menggunakan format Excel .xlsx");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      alert("Ukuran file maksimal 10 MB");
      return;
    }

    setFile(selectedFile);
  };

  const downloadTemplate = async () => {
    try {
      setDownloading(true);

      const response = await api.get(
        "/master-cartons/template-excel",
        {
          responseType: "blob",
          withCredentials: true,
        }
      );

      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "master-carton-template.xlsx";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error("Download template error:", error);

      alert(
        error?.response?.data?.message ||
          "Gagal mengunduh template Excel"
      );
    } finally {
      setDownloading(false);
    }
  };

  const uploadExcel = async () => {
    if (!file) {
      alert("Silakan pilih file Excel terlebih dahulu");
      return;
    }

    try {
      setLoading(true);
      setResult(null);

      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post<UploadResponse>(
        "/master-cartons/upload-excel",
        formData,
        {
          withCredentials: true,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const responseData = response.data;

      if (!responseData.success || !responseData.data) {
        throw new Error(
          responseData.message || "Import Master Carton gagal"
        );
      }

      setResult(responseData.data);

      alert(responseData.message || "Import berhasil diproses");

      setFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error: any) {
      console.error("Upload Master Carton error:", error);

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Gagal melakukan import Master Carton";

      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (size: number) => {
    if (size < 1024) {
      return `${size} Bytes`;
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(2)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (loading) return;

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      handleFileChange(droppedFile);
    }
  };

  return (
    <Layout>
      <div className="space-y-6 p-4 md:p-6">
        {/* PAGE HEADER */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
              <button
                type="button"
                onClick={() => router.back()}
                className="flex items-center gap-1 hover:text-gray-900"
              >
                <ArrowLeft size={15} />
                Back
              </button>

              <span>/</span>
              <span>Master Carton</span>
              <span>/</span>
              <span className="text-gray-900">Import Excel</span>
            </div>

            <h1 className="text-2xl font-semibold text-gray-900">
              Import Master Carton
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Import Master Carton data from an Excel spreadsheet.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Master Carton
          </Button>
        </div>

        {/* UPLOAD SECTION */}
        <div className="rounded-lg border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-50 p-2 text-green-700">
                <FileSpreadsheet size={22} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900">
                  Excel Import
                </h2>

                <p className="text-sm text-gray-500">
                  Upload your Master Carton data.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-5">
            {/* TEMPLATE */}
            <div className="flex flex-col gap-4 rounded-lg border border-blue-200 bg-blue-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="rounded-md bg-white p-2 text-green-700 shadow-sm">
                  <FileCheck size={22} />
                </div>

                <div>
                  <p className="font-medium text-gray-900">
                    Download Excel Template
                  </p>

                  <p className="mt-1 text-sm text-gray-600">
                    Gunakan template resmi agar format kolom sesuai
                    dengan sistem.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={downloadTemplate}
                disabled={downloading}
                className="shrink-0 bg-white"
              >
                {downloading ? (
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}

                {downloading ? "Downloading..." : "Download Template"}
              </Button>
            </div>

            {/* FILE DROPZONE */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Select Excel File
              </label>

              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                onClick={() => {
                  if (!loading) {
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition ${
                  file
                    ? "border-green-300 bg-green-50/40"
                    : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/30"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  disabled={loading}
                  onChange={(event) =>
                    handleFileChange(event.target.files?.[0])
                  }
                />

                {file ? (
                  <div className="mx-auto flex max-w-md items-center gap-4 rounded-lg border bg-white p-4 text-left">
                    <div className="rounded-lg bg-green-100 p-3 text-green-700">
                      <FileSpreadsheet size={28} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {file.name}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatFileSize(file.size)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={(event) => {
                        event.stopPropagation();
                        resetForm();
                      }}
                      className="rounded-md p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                      <Upload size={26} />
                    </div>

                    <p className="font-medium text-gray-800">
                      Drag and drop your Excel file here
                    </p>

                    <p className="mt-2 text-sm text-gray-500">
                      or click to browse files
                    </p>

                    <p className="mt-3 text-xs text-gray-400">
                      Supported format: .xlsx | Maximum size: 10 MB
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* IMPORT RULES */}
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle
                  size={19}
                  className="mt-0.5 shrink-0 text-amber-600"
                />

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-amber-900">
                    Import Rules
                  </p>

                  <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                    <li>Carton Code wajib diisi.</li>
                    <li>Length, Width, dan Height boleh bernilai 0.</li>
                    <li>Nilai dimensi tidak boleh negatif.</li>
                    <li>Volume dihitung otomatis oleh sistem.</li>
                    <li>
                      Kombinasi Carton Code, Length, Width, dan Height
                      yang sudah ada akan dilewati.
                    </li>
                    <li>
                      Baris dengan format tidak valid akan dilaporkan
                      pada hasil import.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* ACTION */}
            <div className="flex flex-col-reverse justify-end gap-3 border-t pt-5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={resetForm}
              >
                Reset
              </Button>

              <Button
                type="button"
                onClick={uploadExcel}
                disabled={!file || loading}
                className="min-w-[160px]"
              >
                {loading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload & Import
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* IMPORT RESULT */}
        {result && (
          <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b px-5 py-4">
              <div className="rounded-lg bg-green-50 p-2 text-green-700">
                <CheckCircle2 size={22} />
              </div>

              <div>
                <h2 className="font-semibold text-gray-900">
                  Import Result
                </h2>

                <p className="text-sm text-gray-500">
                  Import process has been completed.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
              <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                <p className="text-sm font-medium text-green-700">
                  Successfully Imported
                </p>

                <p className="mt-2 text-3xl font-semibold text-green-800">
                  {result.success}
                </p>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-medium text-amber-700">
                  Skipped
                </p>

                <p className="mt-2 text-3xl font-semibold text-amber-800">
                  {result.skipped}
                </p>
              </div>

              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-medium text-red-700">
                  Failed
                </p>

                <p className="mt-2 text-3xl font-semibold text-red-800">
                  {result.failed}
                </p>
              </div>
            </div>

            {/* ERROR DETAILS */}
            {result.errors && result.errors.length > 0 && (
              <div className="border-t">
                <div className="flex items-center justify-between px-5 py-4">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Import Details
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      Rows that were skipped or failed.
                    </p>
                  </div>

                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                    {result.errors.length} Records
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                      <tr>
                        <th className="w-24 px-5 py-3">
                          Excel Row
                        </th>

                        <th className="px-5 py-3">
                          Description
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y">
                      {result.errors.map((item, index) => (
                        <tr
                          key={`${item.row}-${index}`}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-5 py-3 font-medium text-gray-700">
                            {item.row}
                          </td>

                          <td className="px-5 py-3 text-gray-600">
                            {item.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end border-t px-5 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Back to Master Carton
              </Button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
