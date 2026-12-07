/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { useRef, useState } from 'react';
import ExcelJS from 'exceljs';
import api from '@/lib/api';
import Layout from '@/components/layout';
import Select from 'react-select';
import router from 'next/router';
import { ArrowLeft, FileSpreadsheet, Upload, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

type SelectOption = { value: string; label: string };

type TransferPreviewRow = {
    row: number;
    transferNo: string;
    date: string;
    originalWarehouse: string;
    targetWarehouse: string;
    itemCode: string;
    partCode: string;
    itemName: string;
    modelName: string;
    quantity: string;
    unit: string;
    serialNumber: string;
    process: string;
};

type UploadResponse = {
    success: boolean;
    message: string;
    total_rows?: number;
    processed_rows?: number;
    success_count?: number;
    failed_count?: number;
    inbound_numbers?: string[];
    skipped_receipts?: { receipt_id?: string; reason: string }[];
    errors?: { row: number; message: string; detail?: string }[];
    validation_errors?: { row: number; field: string; message: string }[];
};

const REQUIRED_HEADERS = [
    'Transfer No',
    'Date',
    'Original Warehouse',
    'Transfer To Warehouse',
    'Item Code',
    'Part Code Item',
    'Item Name',
    'Model Name Item',
    'Quantity',
    'Unit',
    'Serial Number/Production',
    'Process Item Transfer',
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_PREVIEW_ROWS = 25;

const normalizeHeader = (value: unknown) =>
    String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const excelSerialToDate = (serial: number) => {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
    return date.toISOString().slice(0, 10);
};

const cellToString = (value: any): string => {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'number') return String(value);
    if (typeof value === 'object') {
        if ('result' in value) return cellToString((value as any).result);
        if ('richText' in value && Array.isArray((value as any).richText)) {
            return (value as any).richText.map((part: any) => part.text ?? '').join('').trim();
        }
        if ('text' in value) return String((value as any).text ?? '').trim();
        if ('hyperlink' in value) return String((value as any).text ?? (value as any).hyperlink ?? '').trim();
    }
    return String(value).trim();
};

const dateToISO = (value: string, rawValue?: any): string => {
    if (rawValue instanceof Date) return rawValue.toISOString().slice(0, 10);
    if (typeof rawValue === 'number' && rawValue > 0) return excelSerialToDate(rawValue);
    const text = value.trim();
    if (!text) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);

    const monthNames: Record<string, string> = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const match = text.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})[\s-]+(\d{4})$/);
    if (match) {
        const month = monthNames[match[2].slice(0, 3).toLowerCase()];
        return month ? `${match[3]}-${month}-${match[1].padStart(2, '0')}` : '';
    }
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
};

const getCell = (row: ExcelJS.Row, map: Record<string, number>, name: string) => {
    const col = map[normalizeHeader(name)];
    if (!col) return '';
    const cell = row.getCell(col);
    return cellToString(cell.value);
};

const TransferExcelUpload: React.FC = () => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [rows, setRows] = useState<TransferPreviewRow[]>([]);
    const [totalRows, setTotalRows] = useState(0);
    const [ownerOptions, setOwnerOptions] = useState<SelectOption[]>([]);
    const [selectedOwner, setSelectedOwner] = useState('');
    const [handlingId, setHandlingId] = useState('');
    const [loading, setLoading] = useState(false);
    const [reading, setReading] = useState(false);
    const [message, setMessage] = useState('');
    const [result, setResult] = useState<UploadResponse | null>(null);

    React.useEffect(() => {
        const loadOwners = async () => {
            try {
                const response = await api.get('/owners');
                if (response.data?.success) {
                    setOwnerOptions((response.data.data ?? []).map((item: any) => ({
                        value: String(item.code),
                        label: `${item.code} - ${item.name ?? item.code}`,
                    })));
                }
            } catch (error) {
                console.error('Failed to load owners', error);
                setMessage('Gagal memuat daftar owner.');
            }
        };
        void loadOwners();
    }, []);

    const clearFile = () => {
        setFile(null);
        setRows([]);
        setTotalRows(0);
        setResult(null);
        setMessage('');
        if (inputRef.current) inputRef.current.value = '';
    };

    const readFile = async (selected: File) => {
        setMessage('');
        setResult(null);
        if (!selected.name.toLowerCase().endsWith('.xlsx')) {
            setMessage('Format file harus .xlsx.');
            return;
        }
        if (selected.size > MAX_FILE_SIZE) {
            setMessage('Ukuran file maksimal 10 MB.');
            return;
        }

        setReading(true);
        try {
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(await selected.arrayBuffer());
            const worksheet = workbook.getWorksheet('Item Transfer Detail');
            if (!worksheet) {
                throw new Error("Sheet 'Item Transfer Detail' tidak ditemukan.");
            }

            let headerRowNumber = 0;
            let headerMap: Record<string, number> = {};
            for (let rowNumber = 1; rowNumber <= Math.min(10, worksheet.rowCount); rowNumber++) {
                const candidate: Record<string, number> = {};
                worksheet.getRow(rowNumber).eachCell((cell, columnNumber) => {
                    const key = normalizeHeader(cellToString(cell.value));
                    if (key) candidate[key] = columnNumber;
                });
                if (REQUIRED_HEADERS.every((header) => candidate[normalizeHeader(header)])) {
                    headerRowNumber = rowNumber;
                    headerMap = candidate;
                    break;
                }
            }
            if (!headerRowNumber) {
                throw new Error(`Header tidak lengkap. Kolom wajib: ${REQUIRED_HEADERS.join(', ')}`);
            }

            const parsed: TransferPreviewRow[] = [];
            let dataCount = 0;
            for (let rowNumber = headerRowNumber + 1; rowNumber <= worksheet.rowCount; rowNumber++) {
                const row = worksheet.getRow(rowNumber);
                const values = REQUIRED_HEADERS.map((header) => getCell(row, headerMap, header));
                if (values.every((value) => !value.trim())) continue;
                dataCount++;

                const dateCol = headerMap[normalizeHeader('Date')];
                const dateCell = row.getCell(dateCol);
                const date = dateToISO(getCell(row, headerMap, 'Date'), dateCell.value);

                parsed.push({
                    row: rowNumber,
                    transferNo: getCell(row, headerMap, 'Transfer No'),
                    date,
                    originalWarehouse: getCell(row, headerMap, 'Original Warehouse'),
                    targetWarehouse: getCell(row, headerMap, 'Transfer To Warehouse'),
                    itemCode: getCell(row, headerMap, 'Item Code').replace(/\.0$/, ''),
                    partCode: getCell(row, headerMap, 'Part Code Item'),
                    itemName: getCell(row, headerMap, 'Item Name'),
                    modelName: getCell(row, headerMap, 'Model Name Item'),
                    quantity: getCell(row, headerMap, 'Quantity'),
                    unit: getCell(row, headerMap, 'Unit'),
                    serialNumber: getCell(row, headerMap, 'Serial Number/Production'),
                    process: getCell(row, headerMap, 'Process Item Transfer'),
                });
            }

            if (parsed.length === 0) throw new Error('Tidak ada baris data pada file Excel.');
            setFile(selected);
            setRows(parsed);
            setTotalRows(dataCount);
        } catch (error: any) {
            setFile(null);
            setRows([]);
            setTotalRows(0);
            setMessage(error?.message || 'Gagal membaca file Excel.');
        } finally {
            setReading(false);
        }
    };

    const upload = async () => {
        if (!file || rows.length === 0) {
            setMessage('Pilih file Excel yang valid terlebih dahulu.');
            return;
        }
        if (!selectedOwner) {
            setMessage('Pilih Owner terlebih dahulu.');
            return;
        }
        // if (!handlingId.trim() || !/^\d+$/.test(handlingId.trim())) {
        //     setMessage('Handling ID harus berupa angka bulat non-negatif.');
        //     return;
        // }
        const invalid = rows.find((row) =>
            !row.transferNo || !row.date || !row.originalWarehouse || !row.targetWarehouse ||
            !row.itemCode || !row.quantity || Number(row.quantity) <= 0 ||
            row.process.toLowerCase() !== 'transfer out'
        );
        if (invalid) {
            setMessage(`Data pada baris Excel ${invalid.row} belum valid. Periksa Transfer No, Date, warehouse, Item Code, Quantity, dan Process Item Transfer (harus Transfer Out).`);
            return;
        }

        setLoading(true);
        setMessage('');
        setResult(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('owner_code', selectedOwner);
            formData.append('handling_id', handlingId.trim());

            const response = await api.post('/inbound/upload-transfer-excel', formData, {
                withCredentials: true,
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResult(response.data);
        } catch (error: any) {
            setResult(error?.response?.data ?? {
                success: false,
                message: error?.message || 'Upload gagal. Silakan coba kembali.',
            });
        } finally {
            setLoading(false);
        }
    };

    const uniqueTransfers = new Set(rows.map((row) => row.transferNo).filter(Boolean)).size;

    return (
        <Layout>
            <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <Button type="button" variant="outline" onClick={() => router.back()}>
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back
                    </Button>
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900">Inbound Transfer Excel</h1>
                        <p className="text-sm text-gray-500">Import Transfer Out menjadi inbound berdasarkan Transfer No.</p>
                    </div>
                </div>

                <section className="rounded-lg border bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2">
                        <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                        <h2 className="font-semibold">Upload Configuration</h2>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-sm font-medium">Owner</label>
                            <Select
                                options={ownerOptions}
                                value={ownerOptions.find((option) => option.value === selectedOwner) ?? null}
                                onChange={(option) => setSelectedOwner(option?.value ?? '')}
                                placeholder="Select owner..."
                                isClearable
                            />
                        </div>
                        <div>
                            {/* <label className="mb-1 block text-sm font-medium">Handling ID</label>
                            <input
                                value={handlingId}
                                onChange={(event) => setHandlingId(event.target.value)}
                                inputMode="numeric"
                                placeholder="Enter handling ID"
                                className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm outline-none focus:border-blue-500"
                            /> */}
                        </div>
                    </div>
                    <div className="mt-4 rounded-md bg-blue-50 p-3 text-sm text-blue-900">
                        Supplier diambil dari <b>Original Warehouse</b> dan dicocokkan dengan master supplier.
                        Warehouse inbound diambil dari <b>Transfer To Warehouse</b> dan dicocokkan ke master warehouse.
                        Satu <b>Transfer No</b> menghasilkan satu inbound. Tanggal inbound menggunakan kolom <b>Date</b>.
                    </div>
                </section>

                <section className="rounded-lg border bg-white p-5 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="font-semibold">Excel File</h2>
                        {file && (
                            <button type="button" onClick={clearFile} className="inline-flex items-center gap-1 text-sm text-red-600 hover:text-red-700">
                                <Trash2 className="h-4 w-4" /> Remove
                            </button>
                        )}
                    </div>
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".xlsx"
                        className="block w-full cursor-pointer rounded-md border border-dashed border-gray-300 p-4 text-sm"
                        onChange={(event) => {
                            const selected = event.target.files?.[0];
                            if (selected) void readFile(selected);
                        }}
                    />
                    <p className="mt-2 text-xs text-gray-500">Format .xlsx, maksimal 10 MB. Sheet wajib: Item Transfer Detail.</p>
                    {reading && <p className="mt-3 text-sm text-blue-600">Membaca file Excel...</p>}
                    {file && !reading && (
                        <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-700">
                            <span><b>File:</b> {file.name}</span>
                            <span><b>Rows:</b> {totalRows}</span>
                            <span><b>Transfer No:</b> {uniqueTransfers}</span>
                        </div>
                    )}
                    {message && (
                        <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
                        </div>
                    )}
                </section>

                {rows.length > 0 && (
                    <section className="rounded-lg border bg-white p-5 shadow-sm">
                        <div className="mb-3 flex items-center justify-between">
                            <div>
                                <h2 className="font-semibold">Data Preview</h2>
                                <p className="text-xs text-gray-500">Menampilkan maksimal {MAX_PREVIEW_ROWS} dari {rows.length} baris.</p>
                            </div>
                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">{uniqueTransfers} transfer</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
                                <thead className="bg-gray-50 text-gray-600">
                                    <tr>
                                        {['Row', 'Transfer No', 'Date', 'Original Warehouse', 'Transfer To Warehouse', 'Item Code', 'Quantity', 'Unit', 'Serial', 'Process'].map((heading) => (
                                            <th key={heading} className="whitespace-nowrap px-3 py-2 font-semibold">{heading}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {rows.slice(0, MAX_PREVIEW_ROWS).map((row) => (
                                        <tr key={`${row.row}-${row.itemCode}`}>
                                            <td className="px-3 py-2">{row.row}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.transferNo}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.date}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.originalWarehouse}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.targetWarehouse}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.itemCode}</td>
                                            <td className="px-3 py-2">{row.quantity}</td>
                                            <td className="px-3 py-2">{row.unit}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.serialNumber}</td>
                                            <td className="whitespace-nowrap px-3 py-2">{row.process}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {result && (
                    <section className={`rounded-lg border p-5 ${result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                        <div className="flex items-start gap-3">
                            {result.success ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : <AlertTriangle className="h-5 w-5 text-red-600" />}
                            <div className="min-w-0 flex-1">
                                <h2 className="font-semibold">{result.success ? 'Upload Result' : 'Upload Failed'}</h2>
                                <p className="mt-1 text-sm">{result.message}</p>
                                {result.inbound_numbers?.length ? (
                                    <p className="mt-2 text-sm"><b>Inbound No:</b> {result.inbound_numbers.join(', ')}</p>
                                ) : null}
                                {result.skipped_receipts?.length ? (
                                    <div className="mt-3 text-sm">
                                        <b>Skipped:</b>
                                        <ul className="list-disc pl-5">
                                            {result.skipped_receipts.map((item, index) => <li key={`${item.receipt_id}-${index}`}>{item.receipt_id}: {item.reason}</li>)}
                                        </ul>
                                    </div>
                                ) : null}
                                {result.validation_errors?.length ? (
                                    <ul className="mt-3 list-disc pl-5 text-sm">
                                        {result.validation_errors.map((item, index) => <li key={index}>Row {item.row} - {item.field}: {item.message}</li>)}
                                    </ul>
                                ) : null}
                                {result.errors?.length ? (
                                    <ul className="mt-3 list-disc pl-5 text-sm">
                                        {result.errors.map((item, index) => <li key={index}>Row {item.row} - {item.message}{item.detail ? `: ${item.detail}` : ''}</li>)}
                                    </ul>
                                ) : null}
                            </div>
                        </div>
                    </section>
                )}

                <div className="flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={clearFile} disabled={loading || reading}>Reset</Button>
                    <Button type="button" onClick={upload} disabled={!file || loading || reading || rows.length === 0}>
                        <Upload className="mr-2 h-4 w-4" /> {loading ? 'Uploading...' : 'Upload Transfer'}
                    </Button>
                </div>
            </div>
        </Layout>
    );
};

export default TransferExcelUpload;
