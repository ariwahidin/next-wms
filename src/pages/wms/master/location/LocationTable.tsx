/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry, ColDef } from "ag-grid-community";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import useSWR, { mutate } from "swr";
import { useState } from "react";
// import "ag-grid-community/styles/ag-grid.css";
// import "ag-grid-community/styles/ag-theme-alpine.css";

ModuleRegistry.registerModules([AllCommunityModule]);

const fetcher = (url: string) =>
  api.get(url, { withCredentials: true }).then((res) => {
    if (res.data.success) {
      return res.data.data.map((item: any, key: number) => ({
        ...item,
        no: key + 1,
        edit: true,
      }));
    }
    return [];
  });

const HandleDelete = (id: number) => {
  api.delete(`/locations/${id}`, { withCredentials: true }).then((res) => {
    if (res.data.success === true) {
      mutate("/locations");
    }
  });
};

const LocationTable = ({ setEditData, quickFilterText }: any) => {
  const { data: rowData } = useSWR("/locations", fetcher);

  const [columnDefs] = useState<ColDef[]>([
    {
      field: "no",
      headerName: "No",
      maxWidth: 70,
      sortable: false,
      filter: false,
    },
    { field: "whs_code", headerName: "Whs Code", width: 120 },
    { field: "owner_code", headerName: "Owner", width: 120 },
    { field: "location_code", headerName: "Location", width: 120 },
    { field: "row", headerName: "Row", width: 100 },
    { field: "bay", headerName: "Bay", width: 100 },
    { field: "level", headerName: "Level", width: 100 },
    { field: "bin", headerName: "Bin", width: 100 },
    // { field: "area", headerName: "Area", width: 100 },
    {
      field: "is_active",
      headerName: "Active",
      width: 100,
      cellRenderer: (params) => (params.value ? "Yes" : "No"),
    },

    {
      field: "is_pickable",
      headerName: "Is Pickable",
      width: 120,
      cellRenderer: (params) => (params.value ? "Yes" : "No"),
    },

    {
      headerName: "Actions",
      sortable: false,
      filter: false,
      cellRenderer: (params: any) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditData(params.data)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => HandleDelete(params.data.ID)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]);

  return (
    <div style={{ width: "100%", height: "530px" }}>
      <AgGridReact
        rowData={rowData}
        columnDefs={columnDefs}
        pagination={true}
        paginationPageSize={10}
        domLayout="autoHeight"
        quickFilterText={quickFilterText}
        defaultColDef={{
          sortable: true,
          filter: true,
          resizable: true,
          editable: true,
        }}
      />
    </div>
  );
};

export default LocationTable;
