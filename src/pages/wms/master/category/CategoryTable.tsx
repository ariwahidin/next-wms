
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { AgGridReact } from "ag-grid-react";
import {
  AllCommunityModule,
  ModuleRegistry,
  ColDef,
} from "ag-grid-community";

import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";

import useSWR from "swr";
import { ChangeEvent, useCallback, useMemo, useState } from "react";

import styles from "./CategoryTable.module.css";

ModuleRegistry.registerModules([AllCommunityModule]);

interface Category {
  ID: number;
  code: string;
  name: string;
  remarks: string;
  CreatedAt?: string;
  UpdatedAt?: string;
  CreatedBy?: number;
  UpdatedBy?: number;
  no?: number;
}

interface CategoryTableProps {
  setEditData: (data: Category) => void;
}

// Fetcher khusus Category Table
const fetcher = async (url: string): Promise<Category[]> => {
  const res = await api.get(url, {
    withCredentials: true,
  });

  if (res.data.success && Array.isArray(res.data.data)) {
    return res.data.data.map((item: Category, key: number) => ({
      ...item,
      no: key + 1,
    }));
  }

  return [];
};

// Delete
const CategoryTable = ({ setEditData }: CategoryTableProps) => {

  // PENTING:
  // Gunakan cache key berbeda dari ProductTable.
  // ProductTable menggunakan "/categories" untuk dropdown
  // dengan bentuk data { value, label }.
  const {
    data: rowData,
    error,
    mutate: revalidate,
  } = useSWR<Category[]>(
    ["/categories", "category-table"],
    ([url]) => fetcher(url)
  );

  // Delete handler
  const handleDelete = useCallback(
    async (id: number) => {
      if (!confirm("Are you sure you want to delete this category?")) {
        return;
      }

      try {
        const res = await api.delete(`/categories/${id}`, {
          withCredentials: true,
        });

        if (res.data.success) {
          await revalidate();
        } else {
          alert(res.data.message || "Failed to delete category");
        }
      } catch (err: any) {
        console.error("Failed deleting category:", err);

        alert(
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to delete category"
        );
      }
    },
    [revalidate]
  );

  // Column definitions
  const columnDefs = useMemo<ColDef<Category>[]>(() => [
    {
      field: "no",
      headerName: "No.",
      maxWidth: 70,
      sortable: false,
      filter: false,
    },
    {
      field: "code",
      headerName: "Code",
      width: 120,
    },
    {
      field: "name",
      headerName: "Category Name",
      width: 200,
    },
    {
      field: "remarks",
      headerName: "Remarks",
      flex: 1,
    },
    {
      headerName: "Actions",
      field: "ID",
      pinned: "right",
      width: 100,
      sortable: false,
      filter: false,
      editable: false,
      cellStyle: {
        textAlign: "center",
      },
      cellRenderer: (params: any) => (
        <div className="flex items-center justify-center gap-1 h-full">
          <Button
            onClick={() => setEditData(params.data)}
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Edit"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>

          <Button
            onClick={() => handleDelete(params.data.ID)}
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [setEditData, handleDelete]);

  // Search
  const [quickFilterText, setQuickFilterText] = useState<string>();

  const onFilterTextBoxChanged = useCallback(
    ({ target: { value } }: ChangeEvent<HTMLInputElement>) => {
      setQuickFilterText(value);
    },
    []
  );

  return (
    <div style={{ width: "100%" }}>

      {/* Search */}
      <div className="flex items-center justify-end pb-4">
        <div className={styles.inputWrapper}>
          <svg
            className={styles.searchIcon}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M11.5014 7.00039C11.5014 7.59133 11.385 8.1765 11.1588 8.72246C10.9327 9.26843 10.6012 9.7645 10.1833 10.1824C9.76548 10.6002 9.2694 10.9317 8.72344 11.1578C8.17747 11.384 7.59231 11.5004 7.00136 11.5004C6.41041 11.5004 5.82525 11.384 5.27929 11.1578C4.73332 10.9317 4.23725 10.6002 3.81938 10.1824C3.40152 9.7645 3.07005 9.26843 2.8439 8.72246C2.61776 8.1765 2.50136 7.59133 2.50136 7.00039C2.50136 5.80691 2.97547 4.66232 3.81938 3.81841C4.6633 2.97449 5.80789 2.50039 7.00136 2.50039C8.19484 2.50039 9.33943 2.97449 10.1833 3.81841C11.0273 4.66232 11.5014 5.80691 11.5014 7.00039ZM10.6814 11.7404L14.5314 13.4704C14.605 13.539 14.6642 13.6218 14.7051 13.7138C14.746 13.8058 14.7682 13.9052 14.77 14.0059C14.7717 14.1066 14.7532 14.2066 14.7155 14.3C14.6778 14.3934 14.6216 14.4782 14.5504 14.5494C14.4792 14.6206 14.3943 14.6768 14.301 14.7145C14.2076 14.7522 14.1075 14.7708 14.0068 14.769C13.9061 14.7672 13.8061 14.7452 13.7141 14.7042L10.6814 11.7404Z"
              fill="currentColor"
            />
          </svg>

          <input
            type="text"
            placeholder="Search ..."
            onInput={onFilterTextBoxChanged}
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          Failed to load categories: {error.message}

          <button
            type="button"
            className="ml-2 underline font-semibold"
            onClick={() => revalidate()}
          >
            Retry
          </button>
        </div>
      )}

      {/* AG Grid - mengikuti ProductTable */}
      <AgGridReact
        rowData={rowData}
        columnDefs={columnDefs}
        quickFilterText={quickFilterText}
        pagination={true}
        paginationPageSize={10}
        paginationPageSizeSelector={[10, 25, 50]}
        domLayout="autoHeight"
        defaultColDef={{
          sortable: true,
          filter: true,
          resizable: true,
          editable: false,
        }}
      />

    </div>
  );
};

export default CategoryTable;
