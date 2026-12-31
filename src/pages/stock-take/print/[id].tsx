
"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useParams, useSearchParams } from "next/navigation";
import api from "@/lib/api";
import JsBarcode from "jsbarcode";

type StockTake = {
  id: number;
  code: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type StockTakePrintItem = {
  location: string;
  item_code: string;
  item_name: string;
  division: string;
  unit_model: string;
  case_number: string;
  serial_number: string;
  system_qty: number;
  counted_qty: number;
  difference: number;
};

export default function StockTakePrintPage() {
  const params = useParams();
  const searchParams = useSearchParams();

  const id = params?.id ? String(params.id) : null;
  const rowsParam = searchParams.get("rows") || "";

  const [stockTake, setStockTake] = useState<StockTake | null>(null);
  const [items, setItems] = useState<StockTakePrintItem[]>([]);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const barcodeRef = useRef<SVGSVGElement | null>(null);

  // Fetch print data
  useEffect(() => {
    if (!id) return;

    const fetchItems = async () => {
      setLoading(true);

      try {
        const res = await api.get(`/stock-take/${id}/print`, {
          params: rowsParam ? { rows: rowsParam } : {},
          withCredentials: true,
        });

        if (res.data.success) {
          setItems(
            Array.isArray(res.data.data)
              ? res.data.data
              : []
          );

          setSelectedRows(
            Array.isArray(res.data.rows)
              ? res.data.rows
              : []
          );

          setStockTake(res.data.stock_take);
        }
      } catch (err) {
        console.error("Failed to fetch detail:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [id, rowsParam]);

  // Generate barcode
  useEffect(() => {
    if (barcodeRef.current && id) {
      JsBarcode(
        barcodeRef.current,
        stockTake?.code || id,
        {
          format: "CODE128",
          width: 1.3,
          height: 30,
          fontSize: 10,
          margin: 0,
          displayValue: true,
        }
      );
    }
  }, [id, stockTake]);

  // Automatically open print dialog
  useEffect(() => {
    if (!loading && items.length > 0) {
      const timer = setTimeout(() => {
        window.print();
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [loading, items]);

  // Hide zero quantity
  const displayQty = (val: number) =>
    val === 0 ? "" : val;

  // Format comma-separated values
  const displayList = (value?: string) => {
    if (!value) return "-";

    return (
      value
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
        .join(", ") || "-"
    );
  };

  // Total unique locations
  const totalLocation = new Set(
    items
      .filter((item) => item.location)
      .map((item) => item.location)
  ).size;

  // Detect new location group
  const isNewLocationGroup = (index: number) =>
    index === 0 ||
    items[index].location !== items[index - 1].location;

  // Bold border for new location
  const groupBorderStyle = (
    index: number
  ): CSSProperties =>
    isNewLocationGroup(index)
      ? { borderTop: "2px solid black" }
      : {};

  return (
    <div className="p-2 text-black text-sm relative">

      {/* Barcode */}
      <div className="absolute top-2 right-2">
        <svg ref={barcodeRef}></svg>
      </div>

      {/* Header */}
      <div>
        <p style={{ fontSize: "10px" }}>
          Cycle count ID : {id}
        </p>

        <p style={{ fontSize: "10px" }}>
          Total location : {totalLocation}
        </p>

        <p style={{ fontSize: "10px" }}>
          Location : {selectedRows.join(", ")}
        </p>

        <p style={{ fontSize: "10px" }}>
          Generated on :{" "}
          {stockTake?.created_at
            ? new Date(stockTake.created_at).toLocaleString()
            : "N/A"}
        </p>
      </div>

      {/* Print Table */}
      <table className="w-full border border-black border-collapse text-sm mt-1 table-fixed">

        <thead style={{ fontSize: "10px" }}>
          <tr className="bg-gray-200">

            <th className="border border-black px-1 py-1 w-7">
              No.
            </th>

            <th className="border border-black px-1 py-1 w-20">
              Location
            </th>

            <th className="border border-black px-1 py-1">
              Item
            </th>

            <th className="border border-black px-1 py-1 w-20">
              Unit Model
            </th>

            <th className="border border-black px-1 py-1 w-24">
              Case Number
            </th>

            <th className="border border-black px-1 py-1 w-28">
              Serial Number
            </th>

            <th className="border border-black px-1 py-1 w-10">
              Stock
            </th>

            <th className="border border-black px-1 py-1 w-10">
              Count
            </th>

            <th className="border border-black px-1 py-1 w-10">
              Diff
            </th>

          </tr>
        </thead>

        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={9}
                className="border border-black text-center py-3"
              >
                No item found.
              </td>
            </tr>
          ) : (
            items.map((item, index) => (
              <tr
                key={`${item.location}-${item.item_code}-${index}`}
              >

                {/* No */}
                <td
                  className="border border-black px-1 py-1 text-center align-top"
                  style={{
                    fontSize: "10px",
                    ...groupBorderStyle(index),
                  }}
                >
                  {index + 1}
                </td>

                {/* Location */}
                <td
                  className="border border-black px-1 py-1 align-top"
                  style={{
                    fontSize: "10px",
                    overflowWrap: "anywhere",
                    ...groupBorderStyle(index),
                  }}
                >
                  {item.location}
                </td>

                {/* Item */}
                <td
                  className="border border-black px-1 py-1 align-top"
                  style={{
                    fontSize: "10px",
                    lineHeight: "1.3",
                    overflowWrap: "anywhere",
                    ...groupBorderStyle(index),
                  }}
                >
                  <div style={{ fontWeight: "bold" }}>
                    {item.item_name}
                  </div>

                  <div>
                    {item.item_code}
                  </div>

                  <div>
                    {item.division}
                  </div>
                </td>

                {/* Unit Model */}
                <td
                  className="border border-black px-1 py-1 align-top"
                  style={{
                    fontSize: "10px",
                    overflowWrap: "anywhere",
                    ...groupBorderStyle(index),
                  }}
                >
                  {item.unit_model || "-"}
                </td>

                {/* Case Number */}
                <td
                  className="border border-black px-1 py-1 align-top"
                  style={{
                    fontSize: "10px",
                    lineHeight: "1.3",
                    overflowWrap: "anywhere",
                    ...groupBorderStyle(index),
                  }}
                >
                  {displayList(item.case_number)}
                </td>

                {/* Serial Number */}
                <td
                  className="border border-black px-1 py-1 align-top"
                  style={{
                    fontSize: "10px",
                    lineHeight: "1.3",
                    overflowWrap: "anywhere",
                    ...groupBorderStyle(index),
                  }}
                >
                  {displayList(item.serial_number)}
                </td>

                {/* System Quantity */}
                <td
                  className="border border-black px-1 py-1 text-right align-top"
                  style={{
                    fontSize: "10px",
                    ...groupBorderStyle(index),
                  }}
                >
                  {item.system_qty}
                </td>

                {/* Counted Quantity */}
                <td
                  className="border border-black px-1 py-1 text-right align-top"
                  style={{
                    fontSize: "10px",
                    ...groupBorderStyle(index),
                  }}
                >
                  {displayQty(item.counted_qty)}
                </td>

                {/* Difference */}
                <td
                  className="border border-black px-1 py-1 text-right align-top"
                  style={{
                    fontSize: "10px",
                    ...groupBorderStyle(index),
                  }}
                >
                  {displayQty(item.difference)}
                </td>

              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Signature */}
      <div className="mt-10 flex justify-between">

        <div>
          <p>Counted By:</p>
          <br />
          <br />
          <p>_____________________</p>
        </div>

        <div>
          <p>Supervisor By:</p>
          <br />
          <br />
          <p>_____________________</p>
        </div>

        <div>
          <p>Date:</p>
          <br />
          <br />
          <p>_____________________</p>
        </div>

      </div>

    </div>
  );
}