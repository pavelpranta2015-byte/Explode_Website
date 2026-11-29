"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Save,
  RefreshCw,
  Search,
} from "lucide-react";

interface InventoryDashboardProps {
  products: any[];
  onRefresh: () => void;
}

export const InventoryDashboard: React.FC<InventoryDashboardProps> = ({
  products,
  onRefresh,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [stockChanges, setStockChanges] = useState<{ [variantId: string]: number }>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Flatten variants with parent product info
  const allVariants = React.useMemo(() => {
    const list: any[] = [];
    products.forEach((p) => {
      (p.product_variants || []).forEach((v: any) => {
        list.push({
          productId: p.id,
          productTitle: p.title_en,
          categoryName: p.categories?.name_en || "General",
          image: p.images?.[0] || "/images/categories/ready-to-wear.jpg",
          variantId: v.id,
          sku: v.sku || `${p.slug}-${v.size}`,
          color_en: v.color_en,
          size: v.size,
          color_hex: v.color_hex,
          currentStock: Number(v.stock_quantity) || 0,
          price: Number(v.price) || Number(p.base_price) || 0,
        });
      });
    });
    return list;
  }, [products]);

  const filtered = allVariants.filter(
    (v) =>
      v.productTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.color_en.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleStockChange = (variantId: string, val: number) => {
    setStockChanges((prev) => ({
      ...prev,
      [variantId]: Math.max(0, val),
    }));
  };

  const saveAllChanges = async () => {
    const variantIds = Object.keys(stockChanges);
    if (variantIds.length === 0) return;

    setIsSaving(true);
    setSaveSuccess(false);

    // Group by product
    const productMap = new Map<string, any[]>();
    variantIds.forEach((vid) => {
      const v = allVariants.find((item) => item.variantId === vid);
      if (v) {
        if (!productMap.has(v.productId)) productMap.set(v.productId, []);
        productMap.get(v.productId)!.push({ id: vid, stock_quantity: stockChanges[vid] });
      }
    });

    const updates = Array.from(productMap.entries()).map(([productId, variants]) => ({
      id: productId,
      variants,
    }));

    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });

      if (res.ok) {
        setStockChanges({});
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
        onRefresh();
      }
    } catch {
      // silent
    } finally {
      setIsSaving(false);
    }
  };

  const pendingCount = Object.keys(stockChanges).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
        <div>
          <h2 className="text-xl font-bold font-serif-heading text-[#292B26] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#68734B]" />
            Variant Inventory & Stock Control
          </h2>
          <p className="text-xs text-[#77786F] mt-1">
            Monitor real-time inventory per size and color. Edit quantities in bulk and click Save.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={saveAllChanges}
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md animate-pulse"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? "Saving..." : `Save ${pendingCount} Stock Update(s)`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="p-2.5 rounded-full border border-[#D7C5A5]/60 hover:bg-[#FAF7F2] text-[#465137]"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>All stock adjustments saved successfully. Live storefront updated!</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#77786F] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Filter variants by name, color, SKU..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full border border-[#D7C5A5]/60 bg-white"
        />
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-[#D7C5A5]/40 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#292B26]">
            <thead className="bg-[#FAF7F2] border-b border-[#D7C5A5]/30 uppercase tracking-wider text-[11px] font-bold text-[#465137]">
              <tr>
                <th className="px-5 py-3.5">Product & Variant</th>
                <th className="px-5 py-3.5">Color</th>
                <th className="px-5 py-3.5">Size</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Current Stock</th>
                <th className="px-5 py-3.5 text-right">Adjust Quantity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7C5A5]/20">
              {filtered.map((v) => {
                const pendingStock = stockChanges[v.variantId];
                const activeStock = pendingStock !== undefined ? pendingStock : v.currentStock;

                return (
                  <tr key={v.variantId} className="hover:bg-[#FAF7F2]/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-12 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                          <Image src={v.image} alt={v.productTitle} fill className="object-cover" />
                        </div>
                        <div>
                          <p className="font-semibold text-xs text-[#292B26] line-clamp-1">{v.productTitle}</p>
                          <span className="font-mono text-[10px] text-[#77786F]">{v.sku}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-gray-300 shrink-0"
                          style={{ backgroundColor: v.color_hex }}
                        />
                        <span className="font-medium text-xs">{v.color_en}</span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 font-bold text-xs text-[#465137]">{v.size}</td>

                    <td className="px-5 py-3.5 font-bold text-xs">৳{v.price}</td>

                    <td className="px-5 py-3.5">
                      {activeStock === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-bold">
                          <XCircle className="w-3 h-3" /> Out of Stock
                        </span>
                      ) : activeStock <= 5 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Low ({activeStock})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Healthy
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 font-mono font-bold text-xs">{v.currentStock} units</td>

                    <td className="px-5 py-3.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={activeStock}
                        onChange={(e) => handleStockChange(v.variantId, Number(e.target.value))}
                        className={`w-20 px-2.5 py-1 text-xs font-bold rounded-lg border text-right ${
                          pendingStock !== undefined
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                            : "border-[#D7C5A5] bg-white"
                        }`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
