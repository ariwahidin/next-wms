/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry, ColDef } from "ag-grid-community";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2, CheckCircle2, Circle } from "lucide-react";
import useSWR, { mutate } from "swr";
import { useState } from "react";

ModuleRegistry.registerModules([AllCommunityModule]);

const fetcher = (url: string) =>
    api.get(url, { withCredentials: true }).then((res) => {
        if (res.data.success) {
            return res.data.data.map((item: any, key: number) => ({
                ...item,
                no: key + 1,
            }));
        }
        return [];
    });

const HandleDelete = (id: number) => {
    if (!confirm("Are you sure you want to delete this carton?")) {
        return;
    }

    try {
        api.delete(`/master-cartons/${id}`, { withCredentials: true }).then((res) => {
            if (res.data.success === true) {
                mutate("/master-cartons");
            }
        });
    } catch (error) {
        console.error("Failed deleting data:", error);
    }
};

const MasterCartonTable = ({ setEditData, quickFilterText }) => {
    const { data: rowData, error, mutate } = useSWR("/master-cartons", fetcher);

    const [columnDefs, setColumnDefs] = useState<ColDef[]>([
        { field: "no", headerName: "No.", maxWidth: 70 },
        { field: "carton_code", headerName: "Container Code", width: 150 },
        { field: "carton_name", headerName: "Container Name", width: 150 },
        {
            field: "dimensions",
            headerName: "Dimensions",
            width: 150,
            valueGetter: (params) => {
                const { length, width, height } = params.data;
                return `${length} × ${width} × ${height} cm`;
            }
        },
        {
            field: "volume",
            headerName: "Volume (cm³)",
            width: 120,
            valueFormatter: (params) => params.value?.toFixed(2) || "0.00"
        },
        {
            field: "max_weight",
            headerName: "Max Weight (kg)",
            width: 140,
            valueFormatter: (params) => params.value?.toFixed(2) || "0.00"
        },
        {
            field: "tare_weight",
            headerName: "Tare Weight (kg)",
            width: 140,
            valueFormatter: (params) => params.value?.toFixed(2) || "0.00"
        },
        { field: "material", headerName: "Material", width: 120 },
        {
            field: "is_default",
            headerName: "Default",
            width: 100,
            cellRenderer: (params) => {
                return params.value ? (
                    <CheckCircle2 className="h-5 w-5 text-green-600 mt-2" />
                ) : (
                    <Circle className="h-5 w-5 text-gray-300 mt-2" />
                );
            },
        },
        { field: "description", headerName: "Description", width: 200 },
        {
            headerName: "Actions",
            field: "id",
            maxWidth: 100,
            pinned: "right",
            cellRenderer: (params) => {
                return (
                    <div className="flex gap-1">
                        <Button
                            onClick={() => {
                                setEditData(params.data);
                            }}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                        >
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                            onClick={() => HandleDelete(params.data.id)}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                );
            },
        },
    ]);


    return (
        <div style={{ width: "100%", height: "510px" }}>
            <AgGridReact
                rowData={rowData}
                columnDefs={columnDefs}
                quickFilterText={quickFilterText}
                pagination={true}
                paginationPageSize={10}
                paginationPageSizeSelector={[10, 25, 50]}
                domLayout="autoHeight"
            />
        </div>
    );
};

export default MasterCartonTable;