
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { Package, Printer, RotateCcw, Copy } from 'lucide-react';
import api from '@/lib/api';
import { printDocument } from '@/lib/print';

// =============================================
// INTERFACE
// =============================================

interface PackingItem {
    packing_no: string;
    packing_date: string;

    cust_address: string;
    cust_city: string;

    deliv_to: string;
    deliv_to_name: string;
    deliv_address: string;
    deliv_city: string;

    customer_name: string;

    outbound_no: string;
    shipment_id: string;

    item_id?: number;
    item_code: string;
    item_name: string;

    quantity: number;
    qty_scan: number;
    uom_scan: string;

    pack_ctn_no: string;

    package_type: string;
    package_qty: number;

    qty_per_carton?: number;
    pcs_per_gross?: number;
    pcs_per_dozen?: number;
    pcs_per_set?: number;
    pcs_per_pack?: number;
    pcs_per_case?: number;

    barcode_scan: string;

    ctn_length: number;
    ctn_width: number;
    ctn_height: number;

    ctn_max_weight: number;
    ctn_tare_weight: number;
    ctn_volume: number;
}

type PrintMode = 'MANUAL' | 'PACKAGE_QTY' | 'CARTON';

interface PrintLabel {
    item: PackingItem;
    itemIndex: number;
    copyIndex: number;
    quantityPcs: number | null;
    quantityUom: number | null;
}

// =============================================
// PRINT CONFIGURATION
// =============================================

// A4
const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;

// Label width remains fixed.
const LABEL_WIDTH_MM = 200;

// Minimum label height.
// Actual height grows according to content.
const LABEL_MIN_HEIGHT_MM = 50;

const PAGE_PADDING_MM = 5;
const LABEL_GAP_MM = 2;

const PRINT_MODE_STORAGE_KEY = 'wms-packing-label-print-mode';

// =============================================
// HELPERS
// =============================================

const toFiniteNumber = (
    value: unknown,
    fallback = 0
): number => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const formatQuantity = (value: number): string => {
    if (!Number.isFinite(value)) return '0';
    return String(Number(value.toFixed(10)));
};

const normalizePrintCopies = (value: number): number => {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.floor(value);
};

// =============================================
// MAIN COMPONENT
// =============================================

const CartonLabelPrinter: React.FC = () => {
    const router = useRouter();
    const { packing, id } = router.query;

    const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
    const [printCopies, setPrintCopies] = useState<number[]>([]);
    const [rowPrintModes, setRowPrintModes] = useState<PrintMode[]>([]);

    const [defaultPrintMode, setDefaultPrintMode] =
        useState<PrintMode>('MANUAL');

    const [settingsLoaded, setSettingsLoaded] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const printProcessingRef = useRef(false);

    // =============================================
    // PERSISTED DEFAULT PRINT MODE
    // =============================================

    useEffect(() => {
        try {
            const savedMode = window.localStorage.getItem(
                PRINT_MODE_STORAGE_KEY
            );

            if (
                savedMode === 'MANUAL' ||
                savedMode === 'PACKAGE_QTY' ||
                savedMode === 'CARTON'
            ) {
                setDefaultPrintMode(savedMode);
            }
        } catch (error) {
            console.warn('Unable to read print mode:', error);
        } finally {
            setSettingsLoaded(true);
        }
    }, []);

    useEffect(() => {
        if (!settingsLoaded) return;

        try {
            window.localStorage.setItem(
                PRINT_MODE_STORAGE_KEY,
                defaultPrintMode
            );
        } catch (error) {
            console.warn('Unable to save print mode:', error);
        }
    }, [defaultPrintMode, settingsLoaded]);

    // =============================================
    // PRINT MODE CALCULATION
    // =============================================

    const getCopiesForMode = (
        item: PackingItem,
        mode: PrintMode
    ): number => {
        if (mode === 'PACKAGE_QTY') {
            return normalizePrintCopies(
                toFiniteNumber(item.package_qty)
            );
        }

        if (mode === 'CARTON') {
            const qtyScan = toFiniteNumber(
                item.qty_scan ?? item.quantity
            );

            const qtyPerCarton = toFiniteNumber(
                item.qty_per_carton
            );

            if (qtyScan <= 0) return 0;
            if (qtyPerCarton <= 0) return 1;

            return Math.ceil(qtyScan / qtyPerCarton);
        }

        return 1;
    };

    // =============================================
    // FETCH DATA
    // =============================================

    useEffect(() => {
        if (!packing || !id || !settingsLoaded) return;

        let isMounted = true;

        const fetchData = async () => {
            try {
                setLoading(true);
                setError('');

                const res = await api.get(
                    `/outbound/${id}/packing/${packing}`,
                    {
                        withCredentials: true,
                    }
                );

                if (!isMounted) return;

                const list: PackingItem[] =
                    res.data.data?.list || [];

                setPackingItems(list);

                setPrintCopies(
                    list.map(item =>
                        getCopiesForMode(item, defaultPrintMode)
                    )
                );

                setRowPrintModes(
                    list.map(() => defaultPrintMode)
                );

            } catch (error) {
                console.error('Failed to fetch packing items:', error);

                if (isMounted) {
                    setError('Failed to load packing items.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchData();

        return () => {
            isMounted = false;
        };

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [packing, id, settingsLoaded]);

    // =============================================
    // CARTON NUMBERING
    // =============================================

    const cartonMap = useMemo(() => {
        const cartons = Array.from(
            new Set(
                packingItems.map(item => item.pack_ctn_no)
            )
        ).sort((a, b) => {
            const numberA = Number(a);
            const numberB = Number(b);

            if (
                Number.isFinite(numberA) &&
                Number.isFinite(numberB)
            ) {
                return numberA - numberB;
            }

            return String(a).localeCompare(String(b));
        });

        return new Map(
            cartons.map((carton, index) => [
                carton,
                index + 1,
            ])
        );
    }, [packingItems]);

    const totalCartons = cartonMap.size;

    // =============================================
    // LABEL DATA
    // =============================================

    const labels = packingItems;

    // =============================================
    // UPDATE PRINT COPIES
    // =============================================

    const updatePrintCopies = (
        index: number,
        value: number
    ) => {
        setPrintCopies(previous => {
            const updated = [...previous];

            updated[index] = normalizePrintCopies(value);

            return updated;
        });

        setRowPrintModes(previous => {
            const updated = [...previous];

            updated[index] = 'MANUAL';

            return updated;
        });
    };

    const applyModeToRow = (
        index: number,
        item: PackingItem,
        mode: PrintMode
    ) => {
        setPrintCopies(previous => {
            const updated = [...previous];

            updated[index] = getCopiesForMode(item, mode);

            return updated;
        });

        setRowPrintModes(previous => {
            const updated = [...previous];

            updated[index] = mode;

            return updated;
        });
    };

    const applyModeToAll = (mode: PrintMode) => {
        setDefaultPrintMode(mode);

        setPrintCopies(
            packingItems.map(item =>
                getCopiesForMode(item, mode)
            )
        );

        setRowPrintModes(
            packingItems.map(() => mode)
        );
    };

    const handleDefaultModeChange = (mode: PrintMode) => {
        applyModeToAll(mode);
    };

    const setAllCopiesToOne = () => {
        applyModeToAll('MANUAL');
    };

    const setAllCopiesToPackageQty = () => {
        applyModeToAll('PACKAGE_QTY');
    };

    const setAllCopiesToCarton = () => {
        applyModeToAll('CARTON');
    };

    // =============================================
    // CARTON REMAINDER
    // =============================================

    const getCartonRemainder = (
        item: PackingItem
    ): number => {
        const qtyScan = toFiniteNumber(
            item.qty_scan ?? item.quantity
        );

        const qtyPerCarton = toFiniteNumber(
            item.qty_per_carton
        );

        if (qtyScan <= 0 || qtyPerCarton <= 0) {
            return 0;
        }

        const remainder = qtyScan % qtyPerCarton;

        return remainder > 0 ? remainder : 0;
    };

    const missingCartonConfigCount = packingItems.filter(
        item =>
            toFiniteNumber(item.qty_scan ?? item.quantity) > 0 &&
            toFiniteNumber(item.qty_per_carton) <= 0
    ).length;

    // =============================================
    // TOTAL PRINT LABELS
    // =============================================

    const totalPrintLabels = useMemo(() => {
        return packingItems.reduce(
            (total, _item, index) => {
                return (
                    total +
                    normalizePrintCopies(
                        printCopies[index] ?? 1
                    )
                );
            },
            0
        );
    }, [packingItems, printCopies]);

    // =============================================
    // QUANTITY PER LABEL
    // =============================================

    const getQuantityPcs = (
        item: PackingItem,
        copies: number,
        mode: PrintMode,
        copyIndex = 0
    ): number | null => {
        const qtyScan = toFiniteNumber(
            item.qty_scan ?? item.quantity
        );

        const safeCopies = normalizePrintCopies(copies);

        if (safeCopies <= 0) return null;

        if (mode === 'CARTON') {
            const qtyPerCarton = toFiniteNumber(
                item.qty_per_carton
            );

            if (qtyPerCarton > 0) {
                const remainingQty = Math.max(
                    qtyScan - copyIndex * qtyPerCarton,
                    0
                );

                return Math.min(
                    qtyPerCarton,
                    remainingQty
                );
            }
        }

        return qtyScan / safeCopies;
    };

    const getQuantityUom = (
        item: PackingItem,
        copies: number,
        mode: PrintMode,
        copyIndex = 0
    ): number | null => {
        const qtyScan = toFiniteNumber(
            item.qty_scan ?? item.quantity
        );

        const packageQty = toFiniteNumber(
            item.package_qty
        );

        const safeCopies = normalizePrintCopies(copies);

        if (safeCopies <= 0) return null;

        if (mode === 'CARTON') {
            const pcsForThisLabel =
                getQuantityPcs(
                    item,
                    copies,
                    mode,
                    copyIndex
                ) ?? 0;

            if (qtyScan > 0) {
                return (
                    (pcsForThisLabel * packageQty) /
                    qtyScan
                );
            }

            return 0;
        }

        return packageQty / safeCopies;
    };

    // =============================================
    // EXPAND PRINT LABELS
    // =============================================

    const printLabels = useMemo<PrintLabel[]>(() => {
        const result: PrintLabel[] = [];

        packingItems.forEach((item, itemIndex) => {
            const copies = normalizePrintCopies(
                printCopies[itemIndex] ?? 1
            );

            const mode =
                rowPrintModes[itemIndex] ?? 'MANUAL';

            for (
                let copyIndex = 0;
                copyIndex < copies;
                copyIndex++
            ) {
                result.push({
                    item,
                    itemIndex,
                    copyIndex,

                    quantityPcs: getQuantityPcs(
                        item,
                        copies,
                        mode,
                        copyIndex
                    ),

                    quantityUom: getQuantityUom(
                        item,
                        copies,
                        mode,
                        copyIndex
                    ),
                });
            }
        });

        return result;
    }, [packingItems, printCopies, rowPrintModes]);

    // =============================================
    // GENERAL HELPERS
    // =============================================

    const getUom = (item: PackingItem): string => {
        return item.package_type || item.uom_scan || '-';
    };

    const formatDimension = (
        item: PackingItem
    ): string => {
        const length = toFiniteNumber(item.ctn_length);
        const width = toFiniteNumber(item.ctn_width);
        const height = toFiniteNumber(item.ctn_height);

        if (!length && !width && !height) {
            return '-';
        }

        return `${formatQuantity(length)} x ${formatQuantity(width)} x ${formatQuantity(height)}`;
    };

    const getDeliveryName = (
        item: PackingItem
    ): string => {
        return (
            item.deliv_to_name ||
            item.customer_name ||
            '-'
        );
    };

    const getDeliveryAddress = (
        item: PackingItem
    ): string => {
        return [
            item.deliv_address,
            item.deliv_city,
        ]
            .filter(Boolean)
            .join(', ') || '-';
    };

    // =============================================
    // PRINT
    // =============================================

    const handlePrint = async () => {
        if (
            totalPrintLabels <= 0 ||
            printProcessingRef.current
        ) {
            return;
        }

        const packingNo = packingItems[0]?.packing_no;

        if (!packingNo) {
            setError('Packing number is not available.');
            return;
        }

        printProcessingRef.current = true;

        try {
            await printDocument({
                documentType: 'CARTON_LABEL_BY_ITEM',
                documentNo: packingNo,
                module: 'OUTBOUND',
                printMethod: 'BROWSER',
                printFormat: 'PDF',
                copyCount: 1,
            });

        } catch (error) {
            console.error('Carton label print error:', error);

            alert(
                error instanceof Error
                    ? error.message
                    : 'Failed to process print request.'
            );

        } finally {
            printProcessingRef.current = false;
        }
    };

    // =============================================
    // LOADING
    // =============================================

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <Package className="mx-auto mb-3 h-10 w-10 animate-pulse text-blue-600" />

                    <p className="text-sm text-gray-500">
                        Loading packing labels...
                    </p>
                </div>
            </div>
        );
    }

    // =============================================
    // ERROR
    // =============================================

    if (error) {
        return (
            <div className="p-10 text-center text-red-600">
                {error}
            </div>
        );
    }

    // =============================================
    // RENDER
    // =============================================

    return (
        <>
            {/* =====================================
                SCREEN VIEW
            ===================================== */}

            <div className="screen-only min-h-screen bg-gray-100 p-8">
                <div className="mx-auto max-w-6xl">

                    {/* HEADER */}

                    <div className="mb-6 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-blue-100 p-3">
                                <Package className="h-7 w-7 text-blue-600" />
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold text-gray-800">
                                    Item Packing Label
                                </h1>

                                <p className="mt-1 text-sm text-gray-500">
                                    Individual item packing label generator
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handlePrint}
                            disabled={totalPrintLabels <= 0}
                            className="flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white shadow transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Printer className="h-5 w-5" />

                            Print {totalPrintLabels > 0
                                ? `${totalPrintLabels} Labels`
                                : 'Labels'}
                        </button>
                    </div>

                    {/* SUMMARY */}

                    <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Packing Number
                            </p>

                            <p className="mt-2 font-bold text-gray-800">
                                {packingItems[0]?.packing_no || '-'}
                            </p>
                        </div>

                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Total Cartons
                            </p>

                            <p className="mt-2 text-2xl font-bold text-gray-800">
                                {totalCartons}
                            </p>
                        </div>

                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Total Labels to Print
                            </p>

                            <p className="mt-2 text-2xl font-bold text-blue-600">
                                {totalPrintLabels.toLocaleString('en-US')}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                                A4 pagination automatically adjusts to label height.
                            </p>
                        </div>
                    </div>

                    {/* PRINT INFORMATION */}

                    <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4">
                        <div className="flex items-start gap-3">
                            <Printer className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />

                            <div>
                                <p className="font-semibold text-blue-900">
                                    Print Configuration
                                </p>

                                <p className="mt-1 text-sm text-blue-800">
                                    Paper: A4 Portrait | Label width: 200 mm | Minimum height: 50 mm
                                </p>

                                <p className="mt-1 text-xs text-blue-700">
                                    Label height expands automatically according to content.
                                    Print using A4, Portrait, Scale 100%, Margins None.
                                    Disable browser headers and footers.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* PRINT COPY CONTROLS */}

                    <div className="mb-6 rounded-xl border bg-white p-5 shadow-sm">

                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold text-gray-800">
                                    Print Quantity Settings
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    Set how many copies should be printed for each label.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-end gap-2">

                                <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
                                    Default Print Mode

                                    <select
                                        value={defaultPrintMode}
                                        onChange={event =>
                                            handleDefaultModeChange(
                                                event.target.value as PrintMode
                                            )
                                        }
                                        className="min-w-[190px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                    >
                                        <option value="MANUAL">
                                            Manual / 1 Copy
                                        </option>

                                        <option value="PACKAGE_QTY">
                                            Package Qty
                                        </option>

                                        <option value="CARTON">
                                            Carton
                                        </option>
                                    </select>
                                </label>

                                <button
                                    type="button"
                                    onClick={setAllCopiesToOne}
                                    className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    Reset all to 1
                                </button>

                                <button
                                    type="button"
                                    onClick={setAllCopiesToPackageQty}
                                    className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
                                >
                                    <Copy className="h-4 w-4" />
                                    All = Package Qty
                                </button>

                                <button
                                    type="button"
                                    onClick={setAllCopiesToCarton}
                                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                    <Package className="h-4 w-4" />
                                    All = Carton
                                </button>

                            </div>
                        </div>

                        {/* TABLE */}

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1100px] text-sm">
                                <thead>
                                    <tr className="border-b bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                                        <th className="px-3 py-3">Label</th>
                                        <th className="px-3 py-3">Item Code</th>
                                        <th className="px-3 py-3 text-right">Qty Scan</th>
                                        <th className="px-3 py-3 text-right">Package Qty</th>
                                        <th className="px-3 py-3 text-right">Qty / Carton</th>
                                        <th className="px-3 py-3 text-right">Qty PCS / Label</th>
                                        <th className="px-3 py-3 text-right">Qty UOM / Label</th>
                                        <th className="px-3 py-3 text-center">Print Copies</th>
                                        <th className="px-3 py-3 text-right">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {packingItems.map((item, index) => {
                                        const copies = printCopies[index] ?? 1;
                                        const mode = rowPrintModes[index] ?? 'MANUAL';

                                        const qtyPerLabel = getQuantityPcs(
                                            item,
                                            copies,
                                            mode,
                                            0
                                        );

                                        const qtyUomPerLabel = getQuantityUom(
                                            item,
                                            copies,
                                            mode,
                                            0
                                        );

                                        return (
                                            <tr
                                                key={`${item.pack_ctn_no}-${item.item_code}-${index}`}
                                                className="border-b last:border-0"
                                            >
                                                <td className="px-3 py-3 font-semibold text-gray-700">
                                                    LABEL #{index + 1}

                                                    <div className="mt-1 text-xs font-normal text-gray-400">
                                                        Carton {cartonMap.get(item.pack_ctn_no) || 1} of {totalCartons}
                                                    </div>
                                                </td>

                                                <td className="px-3 py-3 font-medium text-gray-800">
                                                    {item.item_code}

                                                    <div className="mt-1 text-xs text-gray-500">
                                                        {getUom(item)}
                                                    </div>
                                                </td>

                                                <td className="px-3 py-3 text-right tabular-nums">
                                                    {formatQuantity(
                                                        toFiniteNumber(item.qty_scan ?? item.quantity)
                                                    )}
                                                </td>

                                                <td className="px-3 py-3 text-right tabular-nums">
                                                    {formatQuantity(
                                                        toFiniteNumber(item.package_qty)
                                                    )}
                                                </td>

                                                <td className="px-3 py-3 text-right tabular-nums">
                                                    {toFiniteNumber(item.qty_per_carton) > 0
                                                        ? formatQuantity(toFiniteNumber(item.qty_per_carton))
                                                        : '-'}
                                                </td>

                                                <td className="px-3 py-3 text-right font-semibold tabular-nums">
                                                    {qtyPerLabel === null
                                                        ? '-'
                                                        : formatQuantity(qtyPerLabel)}
                                                </td>

                                                <td className="px-3 py-3 text-right font-semibold tabular-nums">
                                                    {qtyUomPerLabel === null
                                                        ? '-'
                                                        : formatQuantity(qtyUomPerLabel)}
                                                </td>

                                                <td className="px-3 py-3 text-center">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="1"
                                                        inputMode="numeric"
                                                        value={copies}
                                                        onChange={event =>
                                                            updatePrintCopies(
                                                                index,
                                                                Number(event.target.value)
                                                            )
                                                        }
                                                        className="w-24 rounded-md border border-gray-300 px-3 py-2 text-center font-semibold tabular-nums outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                                        aria-label={`Print copies for label ${index + 1}`}
                                                    />

                                                    {mode === 'CARTON' &&
                                                        getCartonRemainder(item) > 0 && (
                                                            <p className="mt-1 whitespace-nowrap text-[11px] text-amber-700">
                                                                Last carton: {formatQuantity(getCartonRemainder(item))} PCS
                                                            </p>
                                                        )}
                                                </td>

                                                <td className="px-3 py-3 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                applyModeToRow(index, item, 'CARTON')
                                                            }
                                                            disabled={
                                                                toFiniteNumber(item.qty_per_carton) <= 0
                                                            }
                                                            title="Calculate copies using quantity per carton"
                                                            className="whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
                                                        >
                                                            Carton
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                applyModeToRow(index, item, 'PACKAGE_QTY')
                                                            }
                                                            className="whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                        >
                                                            Package Qty
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {missingCartonConfigCount > 0 && (
                            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                {missingCartonConfigCount} item(s) do not have a valid qty_per_carton.
                                Carton mode keeps those items at 1 copy until packaging data is available.
                            </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                            <p className="text-sm text-gray-500">
                                0 = do not print. Carton mode automatically creates a partial final carton.
                                Default Print Mode is saved in this browser.
                            </p>

                            <p className="text-sm font-semibold text-gray-800">
                                Total copies:{' '}
                                <span className="text-blue-600 tabular-nums">
                                    {totalPrintLabels.toLocaleString('en-US')}
                                </span>
                            </p>
                        </div>
                    </div>

                    {/* LABEL PREVIEW */}

                    <div className="mb-3">
                        <h2 className="font-semibold text-gray-800">
                            Label Preview
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            Preview shows the first generated label for each item.
                            Print output expands all configured copies.
                            Label height adjusts automatically to its content.
                        </p>
                    </div>

                    <div className="space-y-4">
                        {labels.map((item, index) => {
                            const copies = printCopies[index] ?? 1;
                            const mode = rowPrintModes[index] ?? 'MANUAL';

                            return (
                                <div
                                    key={`${item.pack_ctn_no}-${item.item_code}-${index}`}
                                    className="mx-auto max-w-4xl rounded-lg border border-gray-300 bg-white p-4 shadow-sm"
                                >
                                    <div className="mb-3 flex items-center justify-between">
                                        <span className="text-xs font-semibold text-gray-500">
                                            LABEL #{index + 1}
                                        </span>

                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-gray-400">
                                                Carton {cartonMap.get(item.pack_ctn_no) || 1} of {totalCartons}
                                            </span>

                                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                                                {normalizePrintCopies(copies)} copies · {mode}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="rounded border border-gray-300 p-3">
                                        <LabelContent
                                            item={item}
                                            copyNumber={1}
                                            totalCopies={normalizePrintCopies(copies)}
                                            formatDimension={formatDimension}
                                            getDeliveryName={getDeliveryName}
                                            getDeliveryAddress={getDeliveryAddress}
                                            quantityPcs={getQuantityPcs(
                                                item,
                                                copies,
                                                mode,
                                                0
                                            )}
                                            quantityUom={getQuantityUom(
                                                item,
                                                copies,
                                                mode,
                                                0
                                            )}
                                            getUom={getUom}
                                        />
                                    </div>
                                </div>
                            );
                        })}

                        {!labels.length && (
                            <div className="rounded-xl border bg-white p-12 text-center text-gray-500">
                                No packing items found.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* =====================================
                PRINT VIEW
                No fixed page grouping.
                Browser automatically paginates
                according to actual label height.
            ===================================== */}

            <div className="print-only">
                {printLabels.map(printLabel => (
                    <div
                        className="label-container"
                        key={`${printLabel.itemIndex}-${printLabel.copyIndex}`}
                    >
                        <LabelContent
                            item={printLabel.item}
                            copyNumber={printLabel.copyIndex + 1}
                            totalCopies={normalizePrintCopies(
                                printCopies[printLabel.itemIndex] ?? 1
                            )}
                            formatDimension={formatDimension}
                            getDeliveryName={getDeliveryName}
                            getDeliveryAddress={getDeliveryAddress}
                            quantityPcs={printLabel.quantityPcs}
                            quantityUom={printLabel.quantityUom}
                            getUom={getUom}
                        />
                    </div>
                ))}
            </div>

            {/* =====================================
                PRINT CSS
            ===================================== */}

            <style jsx global>{`
                .print-only {
                    display: none;
                }

                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 0;
                    }

                    html,
                    body {
                        width: ${PAGE_WIDTH_MM}mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #fff !important;
                    }

                    body {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    *,
                    *::before,
                    *::after {
                        box-sizing: border-box !important;
                    }

                    .screen-only {
                        display: none !important;
                    }

                    .print-only {
                        display: block !important;

                        width: ${PAGE_WIDTH_MM}mm !important;

                        margin: 0 !important;
                        padding: ${PAGE_PADDING_MM}mm !important;

                        overflow: visible !important;
                    }

                    /*
                     * DYNAMIC LABEL HEIGHT
                     *
                     * Width: fixed 200mm.
                     * Minimum height: 50mm.
                     * Actual height: determined by content.
                     */

                    .label-container {
                        display: block !important;

                        width: ${LABEL_WIDTH_MM}mm !important;
                        min-width: ${LABEL_WIDTH_MM}mm !important;
                        max-width: ${LABEL_WIDTH_MM}mm !important;

                        min-height: ${LABEL_MIN_HEIGHT_MM}mm !important;
                        height: auto !important;
                        max-height: none !important;

                        margin: 0 0 ${LABEL_GAP_MM}mm 0 !important;
                        padding: 2mm !important;

                        overflow: visible !important;

                        border: 1px solid #000 !important;

                        background: #fff !important;
                        color: #000 !important;

                        font-family: Arial, sans-serif !important;

                        /*
                         * Keep each label together whenever
                         * the label fits within the printable page.
                         */

                        break-inside: avoid-page !important;
                        page-break-inside: avoid !important;

                        flex-shrink: 0 !important;
                    }

                    /*
                     * HEADER
                     */

                    .label-container .label-header {
                        display: grid !important;

                        grid-template-columns: 32mm minmax(0, 1fr) !important;

                        gap: 2mm !important;

                        border-bottom: 1px solid #999 !important;

                        padding-bottom: 2mm !important;

                        min-height: 11mm !important;

                        align-items: start !important;
                    }

                    .label-container .label-header-title {
                        font-size: 10pt !important;
                        font-weight: bold !important;

                        overflow-wrap: anywhere !important;
                    }

                    .label-container .label-customer {
                        min-width: 0 !important;

                        font-size: 9pt !important;
                        line-height: 1.4 !important;

                        white-space: normal !important;
                        overflow-wrap: anywhere !important;
                        word-break: normal !important;
                    }

                    .label-container .label-customer-name {
                        font-size: 10pt !important;
                        font-weight: bold !important;
                        text-transform: uppercase !important;

                        white-space: normal !important;
                        overflow-wrap: anywhere !important;
                    }

                    /*
                     * CARTON INFORMATION
                     */

                    .label-container .label-info {
                        display: grid !important;

                        grid-template-columns:
                            minmax(0, 1fr)
                            minmax(0, 1fr)
                            minmax(0, 1fr) !important;

                        gap: 2mm !important;

                        align-items: center !important;

                        border-bottom: 1px solid #999 !important;

                        padding: 2mm 0 !important;

                        font-size: 9pt !important;
                        line-height: 1.4 !important;
                    }

                    .label-container .label-info-center {
                        text-align: center !important;
                    }

                    .label-container .label-info-right {
                        text-align: right !important;

                        overflow-wrap: anywhere !important;
                    }

                    /*
                     * DIMENSION AND WEIGHT
                     */

                    .label-container .label-dimension {
                        display: grid !important;

                        grid-template-columns:
                            minmax(0, 2fr)
                            minmax(0, 1fr) !important;

                        gap: 3mm !important;

                        border-bottom: 1px solid #999 !important;

                        padding: 2mm 0 !important;

                        font-size: 9pt !important;
                        line-height: 1.4 !important;
                    }

                    /*
                     * ITEM TABLE
                     */

                    .label-container .label-table-header,
                    .label-container .label-table-value {
                        display: grid !important;

                        grid-template-columns:
                            minmax(0, 1.6fr)
                            minmax(0, 1.4fr)
                            minmax(0, 0.7fr)
                            minmax(0, 0.7fr)
                            minmax(0, 0.5fr) !important;

                        column-gap: 2mm !important;
                    }

                    .label-container .label-table-header {
                        border-bottom: 1px solid #999 !important;

                        padding: 1.5mm 0 !important;

                        font-size: 9pt !important;
                        font-weight: bold !important;
                        line-height: 1.4 !important;
                    }

                    .label-container .label-table-value {
                        padding: 1.5mm 0 !important;

                        font-size: 9pt !important;
                        line-height: 1.4 !important;
                    }

                    /*
                     * Prevent grid content from forcing
                     * columns outside the label width.
                     */

                    .label-container .label-table-header > div,
                    .label-container .label-table-value > div {
                        min-width: 0 !important;

                        white-space: normal !important;

                        overflow-wrap: anywhere !important;
                        word-break: normal !important;
                    }

                    .label-container .label-bold {
                        font-weight: bold !important;
                    }

                    .label-container .label-uom {
                        margin-top: 1mm !important;

                        font-size: 9pt !important;
                        font-weight: bold !important;

                        overflow-wrap: anywhere !important;
                    }

                    /*
                     * Never clip label content.
                     */

                    .label-container,
                    .label-container * {
                        max-height: none !important;
                    }
                }
            `}</style>
        </>
    );
};

// =============================================
// REUSABLE LABEL COMPONENT
// =============================================

interface LabelContentProps {
    item: PackingItem;

    copyNumber: number;
    totalCopies: number;

    formatDimension: (item: PackingItem) => string;

    getDeliveryName: (item: PackingItem) => string;
    getDeliveryAddress: (item: PackingItem) => string;

    quantityPcs: number | null;
    quantityUom: number | null;

    getUom: (item: PackingItem) => string;
}

// =============================================
// LABEL CONTENT
// =============================================

const LabelContent: React.FC<LabelContentProps> = ({
    item,
    copyNumber,
    totalCopies,
    formatDimension,
    getDeliveryName,
    getDeliveryAddress,
    quantityPcs,
    quantityUom,
    getUom,
}) => {
    return (
        <div className="label-content w-full text-black">

            {/* DELIVERY TO */}

            <div className="label-header grid grid-cols-[32%_68%] border-b border-gray-400 pb-2">
                <div className="label-header-title text-sm font-bold">
                    Delivery To (Tujuan) :
                </div>

                <div className="label-customer text-xs leading-tight">
                    <div className="label-customer-name font-bold uppercase">
                        {getDeliveryName(item)}
                    </div>

                    <div>
                        {getDeliveryAddress(item)}
                    </div>
                </div>
            </div>

            {/* CARTON INFORMATION */}

            <div className="label-info grid grid-cols-3 items-center border-b border-gray-400 py-2 text-xs">
                <div>
                    <span className="font-bold">
                        QTY This Case :
                    </span>{' '}
                    1
                </div>

                <div className="label-info-center text-center font-bold">
                    Carton {copyNumber} of {totalCopies}
                </div>

                <div className="label-info-right text-right font-bold">
                    {item.packing_no}
                </div>
            </div>

            {/* DIMENSION AND WEIGHT */}

            <div className="label-dimension grid grid-cols-2 border-b border-gray-400 py-2 text-xs">
                <div>
                    <div className="font-bold">
                        Dimension L x W x H (cm)
                    </div>

                    <div>
                        {formatDimension(item)}
                    </div>
                </div>

                <div>
                    <div className="font-bold">
                        Weight
                    </div>

                    <div>
                        {item.ctn_max_weight || '-'}
                    </div>
                </div>
            </div>

            {/* ITEM INFORMATION HEADER */}

            <div className="label-table-header grid grid-cols-[1.6fr_1.4fr_.7fr_.7fr_.5fr] border-b border-gray-400 py-2 text-xs font-bold">
                <div>Do No</div>
                <div>Item_code</div>
                <div>Qty_Pcs</div>
                <div>Qty_UOM</div>
                <div>UOM</div>
            </div>

            {/* ITEM INFORMATION VALUE */}

            <div className="label-table-value grid grid-cols-[1.6fr_1.4fr_.7fr_.7fr_.5fr] py-2 text-xs">
                <div className="font-bold">
                    {item.shipment_id || '-'}
                </div>

                <div className="font-bold">
                    {item.item_code}
                </div>

                <div>
                    {quantityPcs === null
                        ? '-'
                        : formatQuantity(quantityPcs)}
                </div>

                <div>
                    {quantityUom === null
                        ? '-'
                        : formatQuantity(quantityUom)}
                </div>

                <div className="label-uom">
                    {getUom(item)}
                </div>
            </div>

        </div>
    );
};

export default CartonLabelPrinter;
