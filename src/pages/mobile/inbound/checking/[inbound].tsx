/* eslint-disable prefer-const */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useRouter } from "next/router";
import { useEffect, useRef, useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import PageHeader from "@/components/mobile/PageHeader";
import { Loader2, List } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { XCircle } from "lucide-react";
import api from "@/lib/api";
import eventBus from "@/utils/eventBus";
import { InventoryPolicy } from "@/types/inventory";
import { Product } from "@/types/item";
import DateInputMobile from "@/components/mobile/DateInputMobile";
import { ParsedQRData, parseQRCode } from "@/utils/qrParser";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ScanItem {
    inboundNo: string;
    id?: number;
    location: string;
    sku: string;
    barcode: string;
    serial: string;
    qaStatus: string;
    scanType?: string;
    qtyScan: number;
    RecDate?: string;
    prodDate?: string;
    expDate?: string;
    lotNo?: string;
    caseNumber?: string;
    cartonNumber?: string;
    itemModel?: string;
    qrRaw?: string;
    uploaded: boolean;
    uom?: string;
    innerSerials?: string[];
    packageType?: string;
    packageQty?: number;
    inboundDetailId?: number;
}

interface ResultCheckItem {
    ID: number;
    inbound_no: string;
    item_code: string;
    barcode: string;
    quantity: number;
    owner_code?: string;
    uom?: string;
    exp_date?: string;
    prod_date?: string;
    lot_number?: string;
}

interface InboundDetail {
    id: number;
    inbound_no: string;
    inbound_detail_id: number;
    item_name?: string;
    item_code: string;
    barcode: string;
    quantity: number;
    scan_qty: number;
    is_serial: boolean;
    owner_code?: string;
    uom?: string;
    exp_date?: string;
    prod_date?: string;
    lot_number?: string;
}

interface ScannedItem {
    id?: number;
    inbound_detail_id: number;
    barcode: string;
    item_code?: string;
    serial_number: string;
    serial_number_2?: string;
    pallet: string;
    location: string;
    qa_status: string;
    whs_code: string;
    scan_type: string;
    quantity: number;
    status?: string;
    is_serial?: boolean;
    prod_date?: string;
    exp_date?: string;
    lot_number?: string;
    case_number?: string;
    item_model?: string;
    uom?: string;
    product?: Product;
}

// ─── Toggle Component ────────────────────────────────────────────────────────

interface ToggleSwitchProps {
    checked: boolean;
    onChange: (val: boolean) => void;
    labelOff?: string;
    labelOn?: string;
}

const ToggleSwitch = ({ checked, onChange, labelOff = "Off", labelOn = "On" }: ToggleSwitchProps) => (
    <div className="flex items-center gap-2 text-sm">
        <span className={`${!checked ? "font-semibold text-gray-800" : "text-gray-400"}`}>{labelOff}</span>
        <button
            type="button"
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${checked ? "bg-blue-500" : "bg-gray-300"
                }`}
        >
            <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"
                    }`}
            />
        </button>
        <span className={`${checked ? "font-semibold text-gray-800" : "text-gray-400"}`}>{labelOn}</span>
    </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

const CheckingPage = () => {
    const router = useRouter();
    const { inbound } = router.query;

    // ── Scan mode ──────────────────────────────────────────────────────────────
    const [isQrMode, setIsQrMode] = useState(false);
    const [qrRawInput, setQrRawInput] = useState("");
    const [parsedQR, setParsedQR] = useState<ParsedQRData | null>(null);

    // ── Scan fields ────────────────────────────────────────────────────────────
    const [scanQa, setScanQa] = useState("A");
    const [scanLocation, setScanLocation] = useState("");
    const [scanBarcode, setScanBarcode] = useState("");
    const [showItemLookup, setShowItemLookup] = useState(false);
    const [searchItemLookup, setSearchItemLookup] = useState("");
    const [selectedInboundDetailId, setSelectedInboundDetailId] = useState<number | null>(null);

    const [serialInputs, setSerialInputs] = useState([""]);
    const [searchInboundDetail, setSearchInboundDetail] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showModalDetail, setShowModalDetail] = useState(false);
    const [invPolicy, setInvPolicy] = useState<InventoryPolicy | undefined>();

    const [prodDate, setProdDate] = useState("");
    const [itemModel, setItemModel] = useState("");
    const [expDate, setExpDate] = useState("");
    const [lotNo, setLotNo] = useState("");
    const [caseNumber, setCaseNumber] = useState("");
    const [cartonNumber, setCartonNumber] = useState("");
    const [uom, setUom] = useState("");
    const [baseUom, setBaseUom] = useState("");
    const [conversionRate, setConversionRate] = useState(1);
    const [scanQty, setScanQty] = useState<string | number>(1);

    const [uniqueProdDates, setUniqueProdDates] = useState<string[]>([]);
    const [uniqueExpDates, setUniqueExpDates] = useState<string[]>([]);
    const [uniqueLotNos, setUniqueLotNos] = useState<string[]>([]);
    const [uniqueQtys, setUniqueQtys] = useState<number[]>([]);

    const [showDialog, setShowDialog] = useState(false);
    const [isSerial, setIsSerial] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmit, setIsSubmit] = useState(false);

    const [listInboundDetailAll, setListInboundDetailAll] = useState<InboundDetail[]>([]);
    const [listInboundDetail, setListInboundDetail] = useState<InboundDetail[]>([]);
    const [listInboundScanned, setListInboundScanned] = useState<ScannedItem[]>([]);
    const [showAllInboundDetails, setShowAllInboundDetails] = useState(true);
    const [resultCheckItems, setResultCheckItems] = useState<ResultCheckItem[]>([]);
    const [innerSerialError, setInnerSerialError] = useState(false);

    // ── Detail modal tab state ─────────────────────────────────────────────────
    const [detailTab, setDetailTab] = useState<"byItem" | "byCarton">("byItem");

    // ── Delete carton confirmation state ──────────────────────────────────────
    const [showDeleteCartonModal, setShowDeleteCartonModal] = useState(false);
    const [pendingDeleteCarton, setPendingDeleteCarton] = useState<string | null>(null);
    const [isDeletingCarton, setIsDeletingCarton] = useState(false);

    // ── Delete all pending items state ────────────────────────────────────────
    const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
    const [isDeletingAll, setIsDeletingAll] = useState(false);
    const [deleteProgress, setDeleteProgress] = useState(0);

    const handleQrInputChange = (raw: string) => {
        setQrRawInput(raw)
        const parsed = parseQRCode(raw)

        if (parsed) {
            setParsedQR(parsed)

            if (parsed.innerSerialRangeError) {
                setInnerSerialError(true)
                eventBus.emit("showAlert", {
                    title: "Serial Range Error!",
                    description: parsed.innerSerialRangeError,
                    type: "error",
                })
                return
            }

            setInnerSerialError(false)

            if (parsed.ean) {
                setScanBarcode(parsed.ean)
            } else {
                setScanBarcode(parsed.sku ?? "")
            }
            if (parsed.mfgDate) setProdDate(parsed.mfgDate)
            if (parsed.batch) setLotNo(parsed.batch)

            if (parsed.labelType === "UNIT") {
                if (parsed.serial) setSerialInputs([parsed.serial])
                setScanQty(1)
            }

            if (parsed.labelType === "CARTON") {
                if (parsed.cartonSerial) setCaseNumber(parsed.cartonSerial)
                if (parsed.cartonSerial) setCartonNumber(parsed.cartonSerial)
                if (parsed.innerSerials && parsed.innerSerials.length > 0) {
                    setSerialInputs(parsed.innerSerials)
                    setScanQty(parsed.innerSerials.length)
                } else if (parsed.qtyPerCarton) {
                    setScanQty(parsed.qtyPerCarton)
                }
            }

        } else {
            setParsedQR(null)
            setInnerSerialError(false)
        }
    }

    const handleModeToggle = (qr: boolean) => {
        setIsQrMode(qr);
        setQrRawInput("");
        setParsedQR(null);
        setScanBarcode("");
        setSelectedInboundDetailId(null);
        setUom("");
        setBaseUom("");
        setConversionRate(1);
        setResultCheckItems([]);
        setProdDate("");
        setLotNo("");
        setCaseNumber("");
        setCartonNumber("");
        setScanQty(1);
        setItemModel("");
        setInnerSerialError(false)
        setTimeout(() => {
            const id = qr ? "qr-input" : "barcode";
            document.getElementById(id)?.focus();
        }, 50);
    };

    // ── Fetch helpers ──────────────────────────────────────────────────────────
    const fetchInboundDetail = useCallback(async () => {
        try {
            const response = await api.get("/mobile/inbound/detail/" + inbound);
            const data = await response.data;
            if (data.success) {
                const filtered: InboundDetail[] = data.data.map((item: any) => ({
                    id: item.ID,
                    inbound_detail_id: item.ID,
                    item_code: item.item_code,
                    item_name: item.item_name,
                    barcode: item.barcode,
                    quantity: item.quantity,
                    scan_qty: item.scan_qty,
                    is_serial: item.is_serial,
                    uom: item.uom,
                    owner_code: item.owner_code,
                    exp_date: item.exp_date,
                    prod_date: item.prod_date,
                    lot_number: item.lot_number,
                }));
                setListInboundDetailAll(filtered);
            }
        } catch (error) {
            console.error("Error fetching inbound detail:", error);
        }
    }, [inbound]);

    const fetchScannedItems = useCallback(async (id?: number) => {
        if (!id) return;
        try {
            const response = await api.get("/mobile/inbound/scan/" + id);
            const data = await response.data;
            if (data.success) {
                const filtered: ScannedItem[] = data.data.map((item: any) => ({
                    id: item.ID,
                    inbound_detail_id: item.inbound_detail_id,
                    item_code: item.item_code,
                    barcode: item.barcode,
                    serial_number: item.serial_number,
                    serial_number_2: item.serial_number_2,
                    pallet: item.pallet,
                    location: item.location,
                    qa_status: item.qa_status,
                    whs_code: item.whs_code,
                    scan_type: item.scan_type,
                    quantity: item.quantity,
                    status: item.status,
                    prod_date: item.prod_date,
                    uom: item.uom,
                    product: item.product,
                    lot_number: item.lot_number,
                    case_number: item.case_number,
                    item_model: item.item_model,
                }));
                setListInboundScanned(filtered);
            }
        } catch (error) {
            console.error("Error fetching scanned items:", error);
        }
    }, []);

    const fetchPolicy = useCallback(async (owner?: string) => {
        if (!owner) return;
        try {
            const response = await api.get("/inventory/policy?owner=" + owner);
            const data = await response.data;
            if (data.success) {
                setInvPolicy(data.data.inventory_policy);
            }
        } catch (error) {
            console.error("Error fetching policy:", error);
        }
    }, []);

    // ── Effects ────────────────────────────────────────────────────────────────
    useEffect(() => {
        if (inbound) fetchInboundDetail();
    }, [inbound]);

    useEffect(() => {
        let result = showAllInboundDetails
            ? listInboundDetailAll
            : listInboundDetailAll.filter((item) => item.quantity !== item.scan_qty);

        if (searchInboundDetail.trim()) {
            const term = searchInboundDetail.toLowerCase();
            result = result.filter((item) =>
                item.item_name.toLowerCase().includes(term) ||
                item.item_code.toLowerCase().includes(term) ||
                item.barcode.toLowerCase().includes(term)
            );
        }

        setListInboundDetail(result);
    }, [listInboundDetailAll, showAllInboundDetails, searchInboundDetail]);

    useEffect(() => {
        if (listInboundDetailAll.length > 0) {
            fetchPolicy(listInboundDetailAll[0].owner_code);
        }
    }, [listInboundDetailAll]);

    useEffect(() => {
        if (!showModalDetail && inbound) {
            fetchInboundDetail();
        }
    }, [showModalDetail]);

    // Reset tab saat modal detail dibuka
    useEffect(() => {
        if (showModalDetail) {
            setDetailTab("byItem");
            setSearchTerm("");
        }
    }, [showModalDetail]);

    useEffect(() => {
        if (!showDialog) return;
        const timeoutId = setTimeout(() => {
            if (isSerial) {
                (document.getElementById("serial-0") as HTMLInputElement)?.focus();
            } else {
                (document.getElementById("qty") as HTMLInputElement)?.focus();
            }
        }, 100);
        return () => clearTimeout(timeoutId);
    }, [showDialog, isSerial]);

    // ── Scan handlers ──────────────────────────────────────────────────────────
    const handleScan = async () => {
        if (!scanLocation.trim() || !scanBarcode.trim()) return;

        if (lotNo.length > 15) {
            eventBus.emit("showAlert", {
                title: "Error!",
                description: "Lot number cannot exceed 15 characters.",
                type: "error",
            });
            return;
        }

        if (isSerial && serialInputs.every((s) => s.trim() === "")) {
            eventBus.emit("showAlert", {
                title: "Error!",
                description: "Serial number cannot be empty.",
                type: "error",
            });
            return;
        }

        let serialNumber =
            serialInputs.length > 1
                ? serialInputs.filter((s) => s.trim() !== "").join("-")
                : serialInputs[0]?.trim() ?? "";

        if (isLoading || isSubmit) return;
        setIsLoading(true);
        setIsSubmit(true);

        let skuSelected = parsedQR?.sku ?? "";

        if (!skuSelected && resultCheckItems[0].item_code) {
            skuSelected = resultCheckItems[0].item_code;
        }

        if (!skuSelected) {
            eventBus.emit("showAlert", {
                title: "Error!",
                description: "Item code cannot be empty.",
                type: "error",
            });
            setIsLoading(false);
            setIsSubmit(false);
            return;
        }


        const newItem: ScanItem = {
            inboundNo: Array.isArray(inbound) ? inbound[0] : (inbound ?? ""),
            id: 0,
            sku: skuSelected,
            location: scanLocation.trim(),
            barcode: scanBarcode.trim(),
            qaStatus: scanQa,
            serial: parsedQR?.serial ?? serialNumber,
            qtyScan: (parsedQR?.labelType === "CARTON" && parsedQR?.ean ? 1 : Number(scanQty)) || 1,
            packageType: uom,
            packageQty: (parsedQR?.labelType === "CARTON" && parsedQR?.ean ? 1 : Number(scanQty)) || 1,
            inboundDetailId: selectedInboundDetailId ?? 0,
            prodDate: prodDate,
            expDate: expDate,
            // lotNo: lotNo,
            lotNo: parsedQR?.batch && !lotNo ? parsedQR.batch : lotNo,
            caseNumber: caseNumber,
            cartonNumber: cartonNumber,
            qrRaw: isQrMode ? qrRawInput : undefined,
            itemModel: parsedQR?.model ?? "",
            // innerSerials: parsedQR?.innerSerials ?? [],
            innerSerials : invPolicy.use_serial_number ? serialInputs.filter((s) => s.trim() !== "") : parsedQR?.innerSerials ?? [],
            // serialNumber: serialNumber,
            uploaded: false,
        };

        console.log("Submitting scan:", newItem);

        try {
            const response = await api.post("/mobile/inbound/scan", newItem);
            const data = await response.data;
            if (data.success) {
                eventBus.emit("showAlert", {
                    title: "Success!",
                    description: data.message,
                    type: "success",
                });
                fetchInboundDetail();
                if (isSerial) {
                    setSerialInputs(serialInputs.map(() => ""));
                    (document.getElementById("serial-0") as HTMLInputElement)?.focus();
                } else {
                    closeDialog();
                }
            }
        } catch (error) {
            console.error("Error submitting scan:", error);
        } finally {
            setTimeout(() => {
                setIsLoading(false);
                setIsSubmit(false);
            }, 900);
        }
    };

    const handleBarcodeSubmit = async (e?: React.FormEvent, selectedItem?: InboundDetail) => {
        e?.preventDefault();

        const barcodeToCheck = selectedItem?.barcode ?? scanBarcode.trim();
        const skuToCheck = selectedItem?.item_code ?? parsedQR?.sku ?? "";
        setSelectedInboundDetailId(selectedItem?.inbound_detail_id ?? null);

        if (!barcodeToCheck.trim()) {
            document.getElementById(isQrMode ? "qr-input" : "barcode")?.focus();
            return;
        }
        if (!scanLocation.trim()) {
            document.getElementById("location")?.focus();
            return;
        }

        const sku = skuToCheck;

        console.log("Checking SKU:", sku, "EAN:", barcodeToCheck, "Inbound:", inbound);

        const newItem = {
            inboundNo: Array.isArray(inbound) ? inbound[0] : (inbound ?? ""),
            id: 0,
            inboundDetailId: selectedItem?.inbound_detail_id ?? selectedInboundDetailId ?? 0,
            location: scanLocation.trim(),
            sku: sku,
            barcode: barcodeToCheck.trim(),
            scanType: "BARCODE",
            qaStatus: scanQa,
            serial: "",
            qtyScan: scanQty as number,
            uploaded: false,
        };

        if (isSubmit) return;
        setIsSubmit(true);

        try {
            const response = await api.post("/mobile/inbound/check", newItem);
            const res = await response.data;
            if (res.success) {
                const data = (res.data ?? []) as Array<{
                    prod_date: string;
                    exp_date: string;
                    lot_number: string;
                    quantity: number;
                    uom: string;
                }>;

                if (res.data?.length > 0) setResultCheckItems(res.data);

                const uomInfo = res.uom ?? res.data?.uom ?? {};
                const resolvedUom = uomInfo.from_uom ?? data[0]?.uom ?? "PCS";
                const rawRate = Number(uomInfo.conversion_rate ?? uomInfo.rate ?? 1);
                const resolvedRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 1;
                const resolvedBaseUom = uomInfo.to_uom ?? res.product?.uom ?? res.data?.product?.uom ?? "PCS";

                setUom(resolvedUom);
                setBaseUom(resolvedBaseUom);
                setConversionRate(resolvedRate);
                setScanBarcode(barcodeToCheck.trim());

                const prodDates: string[] = [...new Set(data.map((d) => d.prod_date))];
                const expDates: string[] = [...new Set(data.map((d) => d.exp_date))];
                const lotNos: string[] = [...new Set(data.map((d) => d.lot_number))];
                const qtys: number[] = [...new Set(data.map((d) => d.quantity))];

                setUniqueProdDates(prodDates);
                setUniqueExpDates(expDates);
                setUniqueLotNos(lotNos);
                setUniqueQtys(qtys);

                if (data.length > 0) {
                    if (prodDates.length === 1 && !prodDate) setProdDate(prodDates[0]);
                    if (expDates.length === 1 && !expDate) setExpDate(expDates[0]);
                    if (lotNos.length === 1 && !lotNo) setLotNo(lotNos[0]);
                    
                }

                setIsSerial(!!res.is_serial);
                if (parsedQR?.labelType === "CARTON" && parsedQR?.ean) setScanQty(1);
                else if (res.is_serial) setScanQty(1);
                setShowDialog(true);
            }
        } catch (error) {
            console.error("Error checking item:", error);
        } finally {
            setIsSubmit(false);
        }
    };

    const handleSelectInboundItem = (item: InboundDetail) => {
        setShowItemLookup(false);
        setSearchItemLookup("");
        setScanBarcode(item.barcode);
        setScanQty(1);
        setProdDate(item.prod_date ?? "");
        setExpDate(item.exp_date ?? "");
        setLotNo(item.lot_number ?? "");
        setParsedQR(null);
        setQrRawInput("");
        void handleBarcodeSubmit(undefined, item);
    };

    const handleSerialSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const emptyIndex = serialInputs.findIndex((s) => s.trim() === "");
        if (emptyIndex !== -1) {
            (document.getElementById(`serial-${emptyIndex}`) as HTMLInputElement)?.focus();
            return;
        }
        handleScan();
    };

    const handleQuantitySubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleScan();
    };

    const handleRemoveItem = async (id: number, inbound_detail_id: number) => {
        if (isSubmit) return;
        setIsSubmit(true);
        try {
            const response = await api.delete("/mobile/inbound/scan/" + id);
            const data = await response.data;
            if (data.success) {
                fetchScannedItems(inbound_detail_id);
                fetchInboundDetail();
            }
        } catch (error) {
            console.error("Error deleting item:", error);
        } finally {
            setIsSubmit(false);
        }
    };

    // ── Delete by carton ───────────────────────────────────────────────────────
    const confirmDeleteCarton = (cartonNumber: string) => {
        setPendingDeleteCarton(cartonNumber);
        setShowDeleteCartonModal(true);
    };

    const handleDeleteCarton = async () => {
        if (!pendingDeleteCarton || isDeletingCarton) return;

        const itemsToDelete = listInboundScanned.filter(
            (item) =>
                item.case_number === pendingDeleteCarton &&
                item.status === "pending" &&
                item.id !== undefined
        );

        if (itemsToDelete.length === 0) {
            setShowDeleteCartonModal(false);
            setPendingDeleteCarton(null);
            return;
        }

        setIsDeletingCarton(true);

        // Ambil inbound_detail_id dari item pertama untuk refresh nanti
        const inboundDetailId = itemsToDelete[0].inbound_detail_id;

        try {
            for (const item of itemsToDelete) {
                await api.delete("/mobile/inbound/scan/" + item.id);
            }
            eventBus.emit("showAlert", {
                title: "Success!",
                description: `Carton ${pendingDeleteCarton} deleted (${itemsToDelete.length} items).`,
                type: "success",
            });
            fetchScannedItems(inboundDetailId);
            fetchInboundDetail();
        } catch (error) {
            console.error("Error deleting carton items:", error);
            eventBus.emit("showAlert", {
                title: "Error!",
                description: "Failed to delete some items in carton.",
                type: "error",
            });
        } finally {
            setIsDeletingCarton(false);
            setShowDeleteCartonModal(false);
            setPendingDeleteCarton(null);
        }
    };

    // ── Delete all pending items ──────────────────────────────────────────────
    const confirmDeleteAllPending = () => {
        const pendingCount = listInboundScanned.filter(
            (item) => item.status === "pending" && item.id !== undefined
        ).length;

        if (pendingCount === 0) {
            eventBus.emit("showAlert", {
                title: "Info",
                description: "No pending items to delete.",
                type: "info",
            });
            return;
        }

        setShowDeleteAllModal(true);
    };

    const handleDeleteAllPending = async () => {
        if (isDeletingAll) return;

        const itemsToDelete = listInboundScanned.filter(
            (item) => item.status === "pending" && item.id !== undefined
        );

        if (itemsToDelete.length === 0) {
            setShowDeleteAllModal(false);
            return;
        }

        setIsDeletingAll(true);
        setDeleteProgress(0);

        const total = itemsToDelete.length;
        let deleted = 0;
        let successCount = 0;

        // Ambil inbound_detail_id untuk refresh
        const inboundDetailId = itemsToDelete[0].inbound_detail_id;

        try {
            for (const item of itemsToDelete) {
                try {
                    await api.delete("/mobile/inbound/scan/" + item.id);
                    successCount++;
                } catch (error) {
                    console.error(`Error deleting item ${item.id}:`, error);
                }

                deleted++;
                // Update progress from 1% to 100%
                const progress = Math.round((deleted / total) * 100);
                setDeleteProgress(progress);

                // Small delay to show progress
                await new Promise(resolve => setTimeout(resolve, 50));
            }

            eventBus.emit("showAlert", {
                title: "Success!",
                description: `Successfully deleted ${successCount} of ${total} pending items.`,
                type: "success",
            });

            // Refresh data
            fetchScannedItems(inboundDetailId);
            fetchInboundDetail();
        } catch (error) {
            console.error("Error during bulk delete:", error);
            eventBus.emit("showAlert", {
                title: "Error!",
                description: "Failed to delete some items.",
                type: "error",
            });
        } finally {
            setIsDeletingAll(false);
            setShowDeleteAllModal(false);
            setDeleteProgress(0);
        }
    };

    const handleConfirmPutaway = async (inbound_no: string) => {
        try {
            const response = await api.put(
                "/mobile/inbound/scan/putaway/" + inbound_no,
                { inboundNo: inbound_no }
            );
            const data = await response.data;
            if (data.success) {
                setShowConfirmModal(false);
                eventBus.emit("showAlert", {
                    title: "Success!",
                    description: data.message ?? "Putaway confirmed",
                    type: "success",
                });
            }
        } catch (error) {
            console.error("Error putaway:", error);
        }
    };

    const closeDialog = () => {
        setShowDialog(false);
        setSerialInputs([""]);
        setScanBarcode("");
        setSelectedInboundDetailId(null);
        setScanQty(1);
        setProdDate("");
        setExpDate("");
        setLotNo("");
        setCaseNumber("");
        setCartonNumber("");
        setUom("");
        setBaseUom("");
        setConversionRate(1);
        setQrRawInput("");
        setParsedQR(null);
        setInnerSerialError(false);
        setTimeout(() => {
            document.getElementById(isQrMode ? "qr-input" : "barcode")?.focus();
        }, 50);
    };

    // ── Derived ────────────────────────────────────────────────────────────────
    const filteredScannedItems = listInboundScanned.filter((item) => {
        const term = searchTerm.toLowerCase();
        if (!term) return true;
        return (
            item.id?.toString().includes(term) ||
            item.inbound_detail_id.toString().includes(term) ||
            item.barcode.toLowerCase().includes(term) ||
            item.serial_number.toLowerCase().includes(term) ||
            item.location.toLowerCase().includes(term) ||
            item.lot_number?.toLowerCase().includes(term) ||
            item.pallet?.toLowerCase().includes(term) ||
            item.case_number?.toLowerCase().includes(term) ||
            item.item_model?.toLowerCase().includes(term) ||
            (item.prod_date ?? "").toLowerCase().includes(term)
        );
    });

    // Group by carton — hanya item yang punya case_number
    const cartonGroups = listInboundScanned
        .filter((item) => item.case_number && item.case_number.trim() !== "")
        .reduce<Record<string, ScannedItem[]>>((acc, item) => {
            const key = item.case_number!;
            if (!acc[key]) acc[key] = [];
            acc[key].push(item);
            return acc;
        }, {});

    const filteredCartonGroups = Object.entries(cartonGroups).filter(([cartonNo]) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
            cartonNo.toLowerCase().includes(term) ||
            cartonGroups[cartonNo].some(
                (item) =>
                    item.serial_number?.toLowerCase().includes(term) ||
                    item.barcode?.toLowerCase().includes(term) ||
                    item.location?.toLowerCase().includes(term)
            )
        );
    });

    const filteredInboundLookupItems = listInboundDetailAll.filter((item) => {
        if (item.quantity <= item.scan_qty) return false;
        const term = searchItemLookup.trim().toLowerCase();
        if (!term) return true;
        return [item.item_code, item.item_name ?? "", item.barcode]
            .some((value) => value.toLowerCase().includes(term));
    });

    const totalScanQty = listInboundDetail.reduce((t, i) => t + i.scan_qty, 0);
    const totalPlanQty = listInboundDetail.reduce((t, i) => t + i.quantity, 0);
    const inboundNo = Array.isArray(inbound) ? inbound[0] : (inbound ?? "");

    // ── Render ─────────────────────────────────────────────────────────────────
    return (
        <>
            <PageHeader title={`Checking ${inboundNo}`} showBackButton />

            <div className="min-h-screen bg-gray-50 p-4 space-y-4 pb-24 max-w-md mx-auto">

                {/* ── Scan Input Card ── */}
                <Card className="mb-4">
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-700">Scan Mode</span>
                            <ToggleSwitch
                                checked={isQrMode}
                                onChange={handleModeToggle}
                                labelOff="EAN"
                                labelOn="QR Code"
                            />
                        </div>

                        <form onSubmit={handleBarcodeSubmit} className="space-y-2">
                            {/* Pallet ID */}
                            <div className="relative">
                                <label htmlFor="location" className="text-sm text-gray-600">
                                    Pallet ID :
                                </label>
                                <div className="flex items-center mt-1">
                                    <Input
                                        autoComplete="off"
                                        autoCorrect="off"
                                        autoCapitalize="off"
                                        spellCheck={false}
                                        id="location"
                                        className="w-full pr-10"
                                        value={scanLocation}
                                        onChange={(e) => setScanLocation(e.target.value)}
                                        autoFocus
                                    />
                                    {scanLocation && (
                                        <button
                                            type="button"
                                            className="absolute right-2 top-11 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                            onClick={() => {
                                                setScanLocation("");
                                                document.getElementById("location")?.focus();
                                            }}
                                        >
                                            <XCircle size={18} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* EAN Mode */}
                            {!isQrMode && (
                                <div className="relative">
                                    <label htmlFor="barcode" className="text-sm text-gray-600">
                                        EAN :
                                    </label>
                                    <div className="flex gap-2 mt-1">
                                        <div className="relative flex-1">
                                            <Input
                                                autoComplete="off"
                                                id="barcode"
                                                className="w-full pr-10"
                                                value={scanBarcode}
                                                onChange={(e) => {
                                                    setScanBarcode(e.target.value);
                                                    setSelectedInboundDetailId(null);
                                                }}
                                            />
                                            {scanBarcode && (
                                                <button
                                                    type="button"
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    onClick={() => {
                                                        setScanBarcode("");
                                                        setSelectedInboundDetailId(null);
                                                        document.getElementById("barcode")?.focus();
                                                    }}
                                                >
                                                    <XCircle size={18} />
                                                </button>
                                            )}
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="shrink-0"
                                            onClick={() => {
                                                setSearchItemLookup("");
                                                setShowItemLookup(true);
                                            }}
                                        >
                                            <List size={16} className="mr-1" /> List
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* QR Code Mode */}
                            {isQrMode && (
                                <div className="space-y-2">
                                    <div className="relative">
                                        <label htmlFor="qr-input" className="text-sm text-gray-600">
                                            QR Code :
                                        </label>
                                        <Input
                                            autoComplete="off"
                                            id="qr-input"
                                            className="w-full mt-1 pr-10 font-mono text-xs"
                                            placeholder="Scan QR code here..."
                                            value={qrRawInput}
                                            onChange={(e) => handleQrInputChange(e.target.value)}
                                        />
                                        {qrRawInput && (
                                            <button
                                                type="button"
                                                className="absolute right-2 top-11 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                onClick={() => {
                                                    setQrRawInput("");
                                                    setParsedQR(null);
                                                    setScanBarcode("");
                                                    setInnerSerialError(false);
                                                    document.getElementById("qr-input")?.focus();
                                                }}
                                            >
                                                <XCircle size={18} />
                                            </button>
                                        )}
                                    </div>

                                    {parsedQR && (
                                        <div className="bg-blue-50 border border-blue-200 rounded p-2 text-xs font-mono space-y-0.5">
                                            {parsedQR.labelType && (
                                                <div>
                                                    <span className="text-gray-500">Type:</span>{" "}
                                                    <span className={parsedQR.labelType === "UNIT" ? "text-purple-600 font-semibold" : "text-blue-600 font-semibold"}>
                                                        {parsedQR.labelType === "UNIT" ? "Unit / Serial" : "Master Carton"}
                                                    </span>
                                                </div>
                                            )}
                                            {parsedQR.sku && <div><span className="text-gray-500">SKU:</span> {parsedQR.sku}</div>}
                                            {parsedQR.ean && <div><span className="text-gray-500">EAN:</span> {parsedQR.ean}</div>}
                                            {parsedQR.product && <div><span className="text-gray-500">Product:</span> {parsedQR.product}</div>}
                                            {parsedQR.model && <div><span className="text-gray-500">Model:</span> {parsedQR.model}</div>}
                                            {parsedQR.serial && <div><span className="text-gray-500">Serial:</span> {parsedQR.serial}</div>}
                                            {parsedQR.mfgDate && <div><span className="text-gray-500">MFG Date:</span> {parsedQR.mfgDate}</div>}
                                            {parsedQR.batch && <div><span className="text-gray-500">Batch:</span> {parsedQR.batch}</div>}
                                            {parsedQR.cartonSerial && <div><span className="text-gray-500">Carton:</span> {parsedQR.cartonSerial}</div>}
                                            {parsedQR.qtyPerCarton && <div><span className="text-gray-500">Qty/Carton:</span> {parsedQR.qtyPerCarton}</div>}
                                            {parsedQR?.innerSerialStart && (
                                                <div>
                                                    <span className="text-gray-500">Serial Range:</span>{" "}
                                                    <span className="text-green-700 font-semibold">
                                                        {parsedQR.innerSerialStart} → {parsedQR.innerSerialEnd}
                                                    </span>
                                                </div>
                                            )}
                                            {parsedQR?.innerSerials && (
                                                <div>
                                                    <span className="text-gray-500">Generated:</span>{" "}
                                                    <span className="text-green-600">{parsedQR.innerSerials.length} serials</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {qrRawInput && !parsedQR && (
                                        <div className="text-xs text-red-500">
                                            QR format is not recognized. Please check the format. Format: (1)SKU=...
                                        </div>
                                    )}
                                </div>
                            )}

                            <Button
                                disabled={isSubmit || (!scanBarcode.trim()) || innerSerialError}
                                type="submit"
                                className="w-full mt-2"
                            >
                                {isSubmit ? (
                                    <>
                                        <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                                        Loading...
                                    </>
                                ) : "Submit"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {/* ── Total Qty ── */}
                <div className="flex justify-center">
                    <span className="text-sm text-gray-600">
                        Total Qty :{" "}
                        <span className="font-semibold">
                            {totalScanQty} / {totalPlanQty}
                        </span>
                    </span>
                </div>

                {/* ── Inbound Detail List ── */}
                <Card>
                    <CardContent className="p-4 space-y-2">
                        <div className="flex items-center gap-2">
                            <span className="text-sm">Show Pending</span>
                            <ToggleSwitch
                                checked={showAllInboundDetails}
                                onChange={setShowAllInboundDetails}
                                labelOff="Pending"
                                labelOn="All"
                            />
                        </div>

                        <Input
                            className="w-full"
                            placeholder="Search item code, sku, ean..."
                            value={searchInboundDetail}
                            onChange={(e) => setSearchInboundDetail(e.target.value)}
                        />

                        {listInboundDetail.length > 0 ? (
                            <ul className="space-y-3">
                                {listInboundDetail.map((item, idx) => (
                                    <li
                                        key={idx}
                                        onClick={() => {
                                            fetchScannedItems(item.inbound_detail_id);
                                            setShowModalDetail(true);
                                        }}
                                        className="flex flex-col border p-3 rounded cursor-pointer hover:bg-gray-100 transition-colors"
                                    >
                                        <div className="text-sm space-y-1">
                                            <div className="flex justify-between">
                                                <div className="font-mono text-xs space-y-0.5">
                                                    <div><span className="text-gray-500">Item Name:</span> {item.item_name}</div>
                                                    <div><span className="text-gray-500">SKU:</span> {item.item_code}</div>
                                                    <div><span className="text-gray-500">EAN:</span> {item.barcode}</div>
                                                    <div>
                                                        <span className="text-gray-500">Scanned:</span>{" "}
                                                        <span className={item.scan_qty >= item.quantity ? "text-green-600 font-semibold" : "text-orange-500 font-semibold"}>
                                                            {item.scan_qty}
                                                        </span>
                                                        {" / "}{item.quantity}{" "}
                                                        <span className="text-gray-500">{item.uom}</span>
                                                    </div>
                                                </div>
                                                {item.is_serial && (
                                                    <div className="text-xs text-right">
                                                        <span className="bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded text-xs">SN</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="text-sm text-gray-400 text-center py-4">Item not found.</div>
                        )}
                    </CardContent>
                </Card>

                {/* ── Inbound Item Lookup Dialog ── */}
                <Dialog open={showItemLookup} onOpenChange={setShowItemLookup}>
                    <DialogContent className="bg-white sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Select Inbound Item</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <Input
                                placeholder="Search SKU, item name, or EAN..."
                                value={searchItemLookup}
                                onChange={(e) => setSearchItemLookup(e.target.value)}
                            />
                            <div className="max-h-[55vh] overflow-y-auto space-y-2">
                                {filteredInboundLookupItems.length > 0 ? (
                                    filteredInboundLookupItems.map((item) => (
                                        <button
                                            type="button"
                                            key={item.inbound_detail_id}
                                            onClick={() => handleSelectInboundItem(item)}
                                            className="w-full rounded-md border p-3 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors"
                                        >
                                            <div className="text-sm font-semibold text-gray-800">{item.item_code}</div>
                                            <div className="text-xs text-gray-600 mt-0.5">{item.item_name || "-"}</div>
                                            <div className="text-xs text-gray-500 font-mono mt-1">EAN: {item.barcode || "-"}</div>
                                            <div className="text-xs text-gray-600 mt-1">
                                                Remaining: <span className="font-semibold text-orange-600">{Math.max(0, item.quantity - item.scan_qty)}</span> / {item.quantity} {item.uom}
                                            </div>
                                        </button>
                                    ))
                                ) : (
                                    <div className="text-sm text-gray-400 text-center py-6">No available inbound items.</div>
                                )}
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* ── Putaway Confirmation Dialog ── */}
                <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
                    <DialogContent className="bg-white">
                        <DialogHeader>
                            <DialogTitle>Putaway Confirmation</DialogTitle>
                        </DialogHeader>
                        <p>Are you sure you want to confirm putaway for <strong>{inboundNo}</strong>?</p>
                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setShowConfirmModal(false)}>
                                Batal
                            </Button>
                            <Button onClick={() => handleConfirmPutaway(inboundNo)}>
                                Confirm
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* ── Detail Scanned Items Dialog ── */}
                <Dialog open={showModalDetail} onOpenChange={setShowModalDetail}>
                    <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="bg-white">
                        <DialogHeader>
                            <DialogTitle>Detail Scanned Items</DialogTitle>
                        </DialogHeader>

                        {/* ── Tabs ── */}
                        <div className="flex border-b border-gray-200">
                            <button
                                type="button"
                                onClick={() => { setDetailTab("byItem"); setSearchTerm(""); }}
                                className={`flex-1 py-2 text-sm font-medium transition-colors ${detailTab === "byItem"
                                    ? "border-b-2 border-blue-500 text-blue-600"
                                    : "text-gray-500 hover:text-gray-700"
                                    }`}
                            >
                                By Item
                            </button>
                            <button
                                type="button"
                                onClick={() => { setDetailTab("byCarton"); setSearchTerm(""); }}
                                className={`flex-1 py-2 text-sm font-medium transition-colors ${detailTab === "byCarton"
                                    ? "border-b-2 border-blue-500 text-blue-600"
                                    : "text-gray-500 hover:text-gray-700"
                                    }`}
                            >
                                By Carton
                                {Object.keys(cartonGroups).length > 0 && (
                                    <span className="ml-1.5 bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded-full">
                                        {Object.keys(cartonGroups).length}
                                    </span>
                                )}
                            </button>
                        </div>

                        <Input
                            className="w-full"
                            placeholder={detailTab === "byItem" ? "Search items..." : "Search carton, serial, location..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />

                        {/* ── By Item Tab ── */}
                        {detailTab === "byItem" && (
                            <>
                                <div className="flex items-center justify-between">
                                    <div className="text-sm text-gray-500">
                                        Total Scanned: {filteredScannedItems.length}
                                    </div>
                                    {listInboundScanned.filter((item) => item.status === "pending").length > 0 && (
                                        <Button
                                            size="sm"
                                            variant="destructive"
                                            className="h-7 text-xs"
                                            onClick={confirmDeleteAllPending}
                                            disabled={isDeletingAll}
                                        >
                                            Delete All Pending
                                        </Button>
                                    )}
                                </div>
                                <div className="max-h-60 overflow-y-auto space-y-2">
                                    {filteredScannedItems.length > 0 ? (
                                        filteredScannedItems.map((item, index) => (
                                            <div
                                                key={index}
                                                className={`p-3 border rounded-lg transition-colors ${item.status === "in stock" ? "bg-green-50" : "bg-blue-50"
                                                    }`}
                                            >
                                                <div className="text-xs space-y-1">
                                                    <div><strong>SKU:</strong> {item.item_code}</div>
                                                    <div className="flex justify-between">
                                                        <span><strong>EAN:</strong> {item.barcode}</span>
                                                        <span className="text-gray-400 text-xs">{item.status}</span>
                                                    </div>
                                                    {"Y" === "Y" && (
                                                        <div><strong>Carton:</strong> {item.case_number}</div>
                                                    )}
                                                    {"Y" === "Y" && (
                                                        <div><strong>Serial:</strong> {item.serial_number}</div>
                                                    )}
                                                    {"Y" === "Y" && item.prod_date && (
                                                        <div><strong>Mfg Date:</strong> {item.prod_date}</div>
                                                    )}
                                                    <div><strong>Pallet ID:</strong> {item.location}</div>
                                                    <div><strong>Lot No:</strong> {item.lot_number}</div>
                                                    <div>
                                                        <strong>Qty / Unit:</strong> {item.quantity} {item.uom}
                                                    </div>
                                                </div>

                                                {item.status === "pending" && (
                                                    <div className="mt-2">
                                                        <Button
                                                            className="h-6"
                                                            disabled={isSubmit}
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => handleRemoveItem(item.id!, item.inbound_detail_id)}
                                                        >
                                                            {isSubmit ? "Deleting..." : "Delete"}
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-gray-500 text-sm text-center py-4">No items found</div>
                                    )}
                                </div>
                            </>
                        )}

                        {/* ── By Carton Tab ── */}
                        {detailTab === "byCarton" && (
                            <>
                                <div className="text-sm text-gray-500">
                                    Total Cartons: {filteredCartonGroups.length}
                                </div>
                                <div className="max-h-60 overflow-y-auto space-y-2">
                                    {filteredCartonGroups.length > 0 ? (
                                        filteredCartonGroups.map(([cartonNo, items]) => {
                                            const hasPending = items.some((i) => i.status === "pending");
                                            const allInStock = items.every((i) => i.status === "in stock");
                                            const firstItem = items[0];

                                            return (
                                                <div
                                                    key={cartonNo}
                                                    className={`border rounded-lg overflow-hidden ${allInStock ? "border-green-200" : "border-blue-200"
                                                        }`}
                                                >
                                                    {/* Carton Header */}
                                                    <div
                                                        className={`flex items-center justify-between px-3 py-2 ${allInStock ? "bg-green-50" : "bg-blue-50"
                                                            }`}
                                                    >
                                                        <div className="space-y-0.5">
                                                            <div className="text-xs font-semibold font-mono text-gray-800">
                                                                {cartonNo}
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                {items.length} item{items.length !== 1 ? "s" : ""}
                                                                {firstItem.location && (
                                                                    <span> · Pallet: <span className="font-medium">{firstItem.location}</span></span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${allInStock
                                                                    ? "bg-green-100 text-green-700"
                                                                    : "bg-orange-100 text-orange-700"
                                                                    }`}
                                                            >
                                                                {allInStock ? "In Stock" : "Pending"}
                                                            </span>
                                                            {hasPending && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    className="h-6 text-xs px-2"
                                                                    onClick={() => confirmDeleteCarton(cartonNo)}
                                                                >
                                                                    Delete Carton
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Carton Items — collapsed list */}
                                                    <div className="divide-y divide-gray-100">
                                                        {items.map((item, i) => (
                                                            <div key={i} className="px-3 py-1.5 text-xs font-mono text-gray-700 bg-white flex justify-between items-center">
                                                                <span className="truncate max-w-[60%]">{item.serial_number || `—`}</span>
                                                                <span className={`text-xs ${item.status === "in stock" ? "text-green-600" : "text-orange-500"}`}>
                                                                    {item.status}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="text-gray-500 text-sm text-center py-4">
                                            No cartons found
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <DialogFooter />
                    </DialogContent>
                </Dialog>

                {/* ── Delete Carton Confirmation Modal ── */}
                <Dialog open={showDeleteCartonModal} onOpenChange={(open) => {
                    if (!isDeletingCarton) {
                        setShowDeleteCartonModal(open);
                        if (!open) setPendingDeleteCarton(null);
                    }
                }}>
                    <DialogContent className="bg-white">
                        <DialogHeader>
                            <DialogTitle>Delete Carton</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-2">
                            <p className="text-sm text-gray-700">
                                Are you sure you want to delete carton{" "}
                                <strong className="font-mono">{pendingDeleteCarton}</strong>?
                            </p>
                            {pendingDeleteCarton && (
                                <p className="text-xs text-gray-500">
                                    This will delete{" "}
                                    <strong>
                                        {
                                            listInboundScanned.filter(
                                                (i) => i.case_number === pendingDeleteCarton && i.status === "pending"
                                            ).length
                                        }
                                    </strong>{" "}
                                    pending item(s) in this carton.
                                </p>
                            )}
                        </div>
                        <DialogFooter>
                            <Button
                                variant="ghost"
                                disabled={isDeletingCarton}
                                onClick={() => {
                                    setShowDeleteCartonModal(false);
                                    setPendingDeleteCarton(null);
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                disabled={isDeletingCarton}
                                onClick={handleDeleteCarton}
                            >
                                {isDeletingCarton ? (
                                    <>
                                        <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                                        Deleting...
                                    </>
                                ) : "Delete"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* ── Delete All Pending Items Modal ── */}
                <Dialog open={showDeleteAllModal} onOpenChange={(open) => {
                    if (!isDeletingAll) {
                        setShowDeleteAllModal(open);
                    }
                }}>
                    <DialogContent className="bg-white">
                        <DialogHeader>
                            <DialogTitle>Delete All Pending Items</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <p className="text-sm text-gray-700">
                                Are you sure you want to delete all pending items?
                            </p>
                            <p className="text-xs text-gray-500">
                                This will delete{" "}
                                <strong>
                                    {listInboundScanned.filter((i) => i.status === "pending" && i.id !== undefined).length}
                                </strong>{" "}
                                pending item(s).
                            </p>

                            {/* Progress Bar */}
                            {isDeletingAll && (
                                <div className="space-y-2">
                                    <div className="w-full bg-gray-200 rounded-full h-6 overflow-hidden">
                                        <div
                                            className="bg-blue-500 h-6 rounded-full transition-all duration-300 flex items-center justify-center"
                                            style={{ width: `${deleteProgress}%` }}
                                        >
                                            <span className="text-xs font-semibold text-white">
                                                {deleteProgress}%
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-xs text-center text-gray-600">
                                        Deleting items... Please wait.
                                    </p>
                                </div>
                            )}
                        </div>
                        <DialogFooter>
                            <Button
                                variant="ghost"
                                disabled={isDeletingAll}
                                onClick={() => {
                                    setShowDeleteAllModal(false);
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                disabled={isDeletingAll}
                                onClick={handleDeleteAllPending}
                            >
                                {isDeletingAll ? (
                                    <>
                                        <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                                        Deleting...
                                    </>
                                ) : "Delete All"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {/* ── Scan Detail Dialog (Serial / Qty) ── */}
            {showDialog && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex sm:items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto">
                        {/* Header */}
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                            <h2 className="text-base font-semibold text-gray-800">Scan Detail</h2>
                            <button
                                onClick={closeDialog}
                                className="text-gray-400 hover:text-gray-600 text-2xl p-1 min-w-[44px] min-h-[44px] flex items-center justify-center"
                                aria-label="Close dialog"
                            >
                                ×
                            </button>
                        </div>

                        <div className="px-4 py-4 pb-6 space-y-4">
                            {/* Item Info */}
                            <div className="p-3 bg-gray-50 rounded-md space-y-1">
                                {resultCheckItems[0]?.item_code && (
                                    <p className="text-xs text-gray-600">
                                        SKU : <span className="font-mono font-semibold">{resultCheckItems[0].item_code}</span>
                                    </p>
                                )}
                                <p className="text-xs text-gray-600">
                                    EAN : <span className="font-mono font-semibold">{scanBarcode}</span>
                                </p>
                                {parsedQR?.product && (
                                    <p className="text-xs text-gray-600">
                                        Product : <span className="font-mono font-semibold">{parsedQR.product}</span>
                                    </p>
                                )}
                                {parsedQR?.model && (
                                    <p className="text-xs text-gray-600">
                                        Model : <span className="font-mono font-semibold">{parsedQR.model}</span>
                                    </p>
                                )}
                                {parsedQR?.batch && (
                                    <p className="text-xs text-gray-600">
                                        Batch : <span className="font-mono font-semibold">{parsedQR.batch}</span>
                                    </p>
                                )}
                                {scanLocation && (
                                    <p className="text-xs text-gray-600">
                                        Pallet ID : <span className="font-mono font-semibold">{scanLocation}</span>
                                    </p>
                                )}
                                {/* {caseNumber && (
                                    <p className="text-xs text-gray-600">
                                        Carton : <span className="font-mono font-semibold">{caseNumber}</span>
                                    </p>
                                )} */}
                                {/* {cartonNumber && (
                                    <p className="text-xs text-gray-600">
                                        Carton : <span className="font-mono font-semibold">{cartonNumber}</span>
                                    </p>
                                )} */}
                                {parsedQR?.innerSerials && (
                                    <p className="text-xs text-gray-600">
                                        Inner Serial : <span className="font-mono font-semibold">
                                            {parsedQR.innerSerialStart + " → " + parsedQR.innerSerialEnd}
                                        </span>
                                    </p>
                                )}
                                {parsedQR?.serial && (
                                    <p className="text-xs text-gray-600">
                                        Serial : <span className="font-mono font-semibold">{parsedQR.serial}</span>
                                    </p>
                                )}
                            </div>

                            {uom && (
                                <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wide text-blue-900">
                                            UOM Conversion
                                        </span>
                                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-semibold text-blue-700">
                                            AUTO EAN
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] text-gray-500">Rate</span>
                                        <span className="text-xs font-semibold text-blue-900">
                                            1 {uom} = {Number(conversionRate).toLocaleString("id-ID", { maximumFractionDigits: 3 })} {baseUom || uom}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 border-t border-blue-100 pt-1.5">
                                        <span className="text-[11px] text-gray-500">Scanned</span>
                                        <span className="text-xs font-bold text-blue-900">
                                            {(Number(scanQty) || 0).toLocaleString("id-ID", { maximumFractionDigits: 3 })} {uom} <span className="font-normal text-blue-500">→</span> {((Number(scanQty) || 0) * conversionRate).toLocaleString("id-ID", { maximumFractionDigits: 3 })} {baseUom || uom}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Serial Form */}
                            {/* {isSerial ? (
                                <form onSubmit={handleSerialSubmit} className="space-y-3">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-700">Serial Numbers :</label>
                                        {serialInputs.map((serial, index) => (
                                            <div key={index} className="relative">
                                                <Input
                                                    autoComplete="off"
                                                    id={`serial-${index}`}
                                                    className="w-full pr-10"
                                                    value={serial}
                                                    onChange={(e) => {
                                                        const newSerials = [...serialInputs];
                                                        newSerials[index] = e.target.value;
                                                        setSerialInputs(newSerials);
                                                    }}
                                                />
                                                {serial && (
                                                    <button
                                                        type="button"
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                        onClick={() => {
                                                            const newSerials = [...serialInputs];
                                                            newSerials[index] = "";
                                                            setSerialInputs(newSerials);
                                                            (document.getElementById(`serial-${index}`) as HTMLInputElement)?.focus();
                                                        }}
                                                    >
                                                        <XCircle size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}

                                        <div className="flex gap-4">
                                            <button
                                                type="button"
                                                className="text-blue-600 hover:text-blue-800 text-sm font-semibold"
                                                onClick={() => setSerialInputs([...serialInputs, ""])}
                                            >
                                                + Add Serial
                                            </button>
                                            {serialInputs.length > 1 && (
                                                <button
                                                    type="button"
                                                    className="text-red-600 hover:text-red-800 text-sm font-semibold"
                                                    onClick={() => setSerialInputs(serialInputs.slice(0, -1))}
                                                >
                                                    − Remove Last
                                                </button>
                                            )}
                                        </div>

                                        {serialInputs.length > 1 && (
                                            <div className="text-xs text-gray-500 break-all">
                                                Combined: {serialInputs.filter((s) => s.trim() !== "").join("-")}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <Button type="submit" className="w-full" disabled={isSubmit}>
                                            {isSubmit ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Loading...</> : "Submit"}
                                        </Button>
                                        <Button type="button" className="w-full" variant="outline" onClick={closeDialog}>
                                            Cancel
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={handleQuantitySubmit} className="space-y-3">

                                    {invPolicy?.use_production_date && (
                                        <div className="flex flex-col">
                                            <DateInputMobile
                                                label="Prod Date :"
                                                value={prodDate}
                                                onChange={(e) => setProdDate(e.target.value)}
                                            />
                                        </div>
                                    )}

                                    {invPolicy?.require_expiry_date && (
                                        <div className="flex flex-col">
                                            <DateInputMobile
                                                label="Exp Date :"
                                                value={expDate}
                                                onChange={(e) => setExpDate(e.target.value)}
                                            />
                                        </div>
                                    )}

                                    {invPolicy?.use_lot_no && (
                                        <div className="flex flex-col">
                                            <label htmlFor="lot_no" className="text-sm font-bold text-gray-700">
                                                Lot No. / Batch No. :
                                            </label>
                                            <div className="relative">
                                                <Input
                                                    type="text"
                                                    id="lot_no"
                                                    list="lotNoOptions"
                                                    className="w-full text-xs"
                                                    value={parsedQR?.batch && !lotNo ? parsedQR.batch : lotNo}
                                                    onChange={(e) => setLotNo(e.target.value)}
                                                    placeholder="Enter lot number..."
                                                    autoComplete="off"
                                                    readOnly={parsedQR?.batch ? true : false}
                                                />
                                                <datalist id="lotNoOptions">
                                                    {uniqueLotNos.map((d, i) => <option key={i} value={d} />)}
                                                </datalist>
                                                {lotNo && (
                                                    <button
                                                        type="button"
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                        onClick={() => {
                                                            setLotNo("");
                                                            document.getElementById("lot_no")?.focus();
                                                        }}
                                                        disabled={parsedQR?.batch ? true : false}
                                                    >
                                                        <XCircle size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-col">
                                        <label htmlFor="lot_no" className="text-sm font-bold text-gray-700">
                                            Carton No. :
                                        </label>
                                        <div className="relative">
                                            <Input
                                                type="text"
                                                id="carton_number"
                                                // list="lotNoOptions"
                                                className="w-full text-xs"
                                                value={parsedQR?.cartonSerial ? parsedQR.cartonSerial : cartonNumber}
                                                onChange={(e) => setCartonNumber(e.target.value)}
                                                placeholder="Enter carton number..."
                                                autoComplete="off"
                                                readOnly={parsedQR?.cartonSerial ? true : false}
                                            />
                                            {cartonNumber && (
                                                <button
                                                    type="button"
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    onClick={() => {
                                                        setCartonNumber("");
                                                        document.getElementById("carton_number")?.focus();
                                                    }}
                                                    disabled={parsedQR?.cartonSerial ? true : false}
                                                >
                                                    <XCircle size={18} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {invPolicy?.use_serial_number && isSerial && (
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-700">Serial Numbers :</label>
                                            {serialInputs.map((serial, index) => (
                                                <div key={index} className="relative">
                                                    <Input
                                                        autoComplete="off"
                                                        id={`serial-${index}`}
                                                        className="w-full pr-10"
                                                        value={serial}
                                                        onChange={(e) => {
                                                            const newSerials = [...serialInputs];
                                                            newSerials[index] = e.target.value;
                                                            setSerialInputs(newSerials);
                                                        }}
                                                    />
                                                    {serial && (
                                                        <button
                                                            type="button"
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                            onClick={() => {
                                                                const newSerials = [...serialInputs];
                                                                newSerials[index] = "";
                                                                setSerialInputs(newSerials);
                                                                (document.getElementById(`serial-${index}`) as HTMLInputElement)?.focus();
                                                            }}
                                                        >
                                                            <XCircle size={18} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}

                                            <div className="flex gap-4">
                                                <button
                                                    type="button"
                                                    className="text-blue-600 hover:text-blue-800 text-sm font-semibold"
                                                    onClick={() => setSerialInputs([...serialInputs, ""])}
                                                >
                                                    + Add Serial
                                                </button>
                                                {serialInputs.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="text-red-600 hover:text-red-800 text-sm font-semibold"
                                                        onClick={() => setSerialInputs(serialInputs.slice(0, -1))}
                                                    >
                                                        − Remove Last
                                                    </button>
                                                )}
                                            </div>

                                            {serialInputs.length > 1 && (
                                                <div className="text-xs text-gray-500 break-all">
                                                    Combined: {serialInputs.filter((s) => s.trim() !== "").join("-")}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex flex-col">
                                        <label htmlFor="qty" className="text-sm font-bold text-gray-700">
                                            Qty / Unit :
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                min={1}
                                                type="number"
                                                id="qty"
                                                list="qtyOptions"
                                                className="w-28 text-xs"
                                                value={scanQty}
                                                autoComplete="off"
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val === "") { setScanQty(""); return; }
                                                    const num = Number(val);
                                                    setScanQty(num < 1 ? 1 : num);
                                                }}
                                                onWheel={(e) => (e.target as HTMLInputElement).blur()}
                                            />
                                            <datalist id="qtyOptions">
                                                {uniqueQtys.map((d, i) => <option key={i} value={d} />)}
                                            </datalist>
                                            <Input
                                                type="text"
                                                id="unit"
                                                className="w-20 text-xs"
                                                readOnly
                                                value={uom}
                                            />
                                        </div>
                                        {uom && (
                                            <div className="text-xs text-blue-700 mt-1">
                                                Conversion: {Number(scanQty || 0)} {uom} = {(Number(scanQty || 0) * conversionRate).toLocaleString()} {baseUom || uom}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <Button type="submit" className="w-full" disabled={isSubmit}>
                                            {isSubmit ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Loading...</> : "Submit"}
                                        </Button>
                                        <Button type="button" className="w-full" variant="outline" onClick={closeDialog}>
                                            Cancel
                                        </Button>
                                    </div>
                                </form>
                            )} */}


                            <form onSubmit={handleQuantitySubmit} className="space-y-3">

                                {invPolicy?.use_production_date && (
                                    <div className="flex flex-col">
                                        <DateInputMobile
                                            label="Prod Date :"
                                            value={prodDate}
                                            onChange={(e) => setProdDate(e.target.value)}
                                        />
                                    </div>
                                )}

                                {invPolicy?.require_expiry_date && (
                                    <div className="flex flex-col">
                                        <DateInputMobile
                                            label="Exp Date :"
                                            value={expDate}
                                            onChange={(e) => setExpDate(e.target.value)}
                                        />
                                    </div>
                                )}

                                {invPolicy?.use_lot_no && (
                                    <div className="flex flex-col">
                                        <label htmlFor="lot_no" className="text-sm font-bold text-gray-700">
                                            Lot No. / Batch No. :
                                        </label>
                                        <div className="relative">
                                            <Input
                                                type="text"
                                                id="lot_no"
                                                list="lotNoOptions"
                                                className="w-full text-xs"
                                                value={parsedQR?.batch && !lotNo ? parsedQR.batch : lotNo}
                                                onChange={(e) => setLotNo(e.target.value)}
                                                placeholder="Enter lot number..."
                                                autoComplete="off"
                                                readOnly={parsedQR?.batch ? true : false}
                                            />
                                            <datalist id="lotNoOptions">
                                                {uniqueLotNos.map((d, i) => <option key={i} value={d} />)}
                                            </datalist>
                                            {lotNo && (
                                                <button
                                                    type="button"
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                    onClick={() => {
                                                        setLotNo("");
                                                        document.getElementById("lot_no")?.focus();
                                                    }}
                                                    disabled={parsedQR?.batch ? true : false}
                                                >
                                                    <XCircle size={18} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col">
                                    <label htmlFor="lot_no" className="text-sm font-bold text-gray-700">
                                        Carton No. :
                                    </label>
                                    <div className="relative">
                                        <Input
                                            type="text"
                                            id="carton_number"
                                            // list="lotNoOptions"
                                            className="w-full text-xs"
                                            value={parsedQR?.cartonSerial ? parsedQR.cartonSerial : cartonNumber}
                                            onChange={(e) => setCartonNumber(e.target.value)}
                                            placeholder="Enter carton number..."
                                            autoComplete="off"
                                            readOnly={parsedQR?.cartonSerial ? true : false}
                                        />
                                        {cartonNumber && (
                                            <button
                                                type="button"
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                onClick={() => {
                                                    setCartonNumber("");
                                                    document.getElementById("carton_number")?.focus();
                                                }}
                                                disabled={parsedQR?.cartonSerial ? true : false}
                                            >
                                                <XCircle size={18} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {invPolicy?.use_serial_number && isSerial && (
                                    <div className="space-y-0.5">
                                        <label className="text-sm font-bold text-gray-700">Serial Numbers :</label>
                                        {serialInputs.map((serial, index) => (
                                            <div key={index} className="relative">
                                                <Input
                                                    autoComplete="off"
                                                    id={`serial-${index}`}
                                                    className="w-full pr-10"
                                                    value={serial}
                                                    placeholder="Enter serial number..."
                                                    onChange={(e) => {
                                                        const newSerials = [...serialInputs];
                                                        newSerials[index] = e.target.value;
                                                        setSerialInputs(newSerials);
                                                    }}
                                                />
                                                {serial && (
                                                    <button
                                                        type="button"
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                                        onClick={() => {
                                                            const newSerials = [...serialInputs];
                                                            newSerials[index] = "";
                                                            setSerialInputs(newSerials);
                                                            (document.getElementById(`serial-${index}`) as HTMLInputElement)?.focus();
                                                        }}
                                                    >
                                                        <XCircle size={18} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}

                                        <div className="flex gap-4">
                                            <button
                                                type="button"
                                                className="text-blue-600 hover:text-blue-800 text-sm font-semibold"
                                                onClick={() => setSerialInputs([...serialInputs, ""])}
                                            >
                                                + Add Serial
                                            </button>
                                            {serialInputs.length > 1 && (
                                                <button
                                                    type="button"
                                                    className="text-red-600 hover:text-red-800 text-sm font-semibold"
                                                    onClick={() => setSerialInputs(serialInputs.slice(0, -1))}
                                                >
                                                    − Remove Last
                                                </button>
                                            )}
                                        </div>

                                        {serialInputs.length > 1 && (
                                            <div className="text-xs text-gray-500 break-all">
                                                Combined: {serialInputs.filter((s) => s.trim() !== "").join("-")}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="flex flex-col">
                                    <label htmlFor="qty" className="text-sm font-bold text-gray-700">
                                        Qty / Unit :
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            min={1}
                                            type="number"
                                            id="qty"
                                            list="qtyOptions"
                                            className="w-28 text-xs"
                                            value={scanQty}
                                            autoComplete="off"
                                            placeholder="Qty"
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (val === "") { setScanQty(""); return; }
                                                const num = Number(val);
                                                setScanQty(num < 1 ? 1 : num);
                                            }}
                                            onWheel={(e) => (e.target as HTMLInputElement).blur()}
                                        />
                                        <datalist id="qtyOptions">
                                            {uniqueQtys.map((d, i) => <option key={i} value={d} />)}
                                        </datalist>
                                        <Input
                                            type="text"
                                            id="unit"
                                            className="w-20 text-xs"
                                            readOnly
                                            value={uom}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2">
                                    <Button type="submit" className="w-full" disabled={isSubmit}>
                                        {isSubmit ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Loading...</> : "Submit"}
                                    </Button>
                                    <Button type="button" className="w-full" variant="outline" onClick={closeDialog}>
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default CheckingPage;