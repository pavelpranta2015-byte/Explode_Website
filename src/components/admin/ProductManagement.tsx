"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Filter,
  Check,
  X,
  Package,
  Layers,
  Sparkles,
  DownloadCloud,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { ProductFormModal } from "./ProductFormModal";

interface ProductManagementProps {
  products: any[];
  categories: any[];
  onRefresh: () => void;
  adminToken?: string;
}

export const ProductManagement: React.FC<ProductManagementProps> = ({
  products,
  categories,
  onRefresh,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [sortBy, setSortBy] = useState("category-alpha");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);

  // Quick edit state (inline price and stock)
  const [quickEditingId, setQuickEditingId] = useState<string | null>(null);
  const [quickPrice, setQuickPrice] = useState<number>(0);
  const [quickStock, setQuickStock] = useState<number>(0);
  const [isSavingQuick, setIsSavingQuick] = useState(false);

  // Import utility state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<any | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);

  // Notification
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  // Calculate Metrics from actual database products
  const metrics = useMemo(() => {
    let totalStock = 0;
    let published = 0;
    let hidden = 0;
    let lowStock = 0;
    let outOfStock = 0;

    products.forEach((p) => {
      if (p.is_active) published++;
      else hidden++;

      const stockSum = (p.product_variants || []).reduce(
        (acc: number, v: any) => acc + (Number(v.stock_quantity) || 0),
        0
      );
      totalStock += stockSum;

      if (stockSum === 0) outOfStock++;
      else if (stockSum <= 3) lowStock++;
    });

    return {
      totalProducts: products.length,
      published,
      hidden,
      totalStock,
      lowStock,
      outOfStock,
    };
  }, [products]);

  // Filtered and Sorted Products
  const filteredProducts = useMemo(() => {
    let list = [...products];

    // Search
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.title_en?.toLowerCase().includes(q) ||
          p.title_bn?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.slug?.toLowerCase().includes(q)
      );
    }

    // Category
    if (categoryFilter !== "all") {
      list = list.filter((p) => p.category_id === categoryFilter || p.categories?.slug === categoryFilter);
    }

    // Status
    if (statusFilter === "published") {
      list = list.filter((p) => p.is_active);
    } else if (statusFilter === "hidden") {
      list = list.filter((p) => !p.is_active);
    }

    // Stock
    if (stockFilter === "low") {
      list = list.filter((p) => {
        const s = (p.product_variants || []).reduce((acc: number, v: any) => acc + (Number(v.stock_quantity) || 0), 0);
        return s > 0 && s <= 3;
      });
    } else if (stockFilter === "out") {
      list = list.filter((p) => {
        const s = (p.product_variants || []).reduce((acc: number, v: any) => acc + (Number(v.stock_quantity) || 0), 0);
        return s === 0;
      });
    }

    // Sort
    switch (sortBy) {
      case "category-alpha":
        list.sort((a, b) => {
          const catA = String(a.categories?.name_en || "").toLowerCase();
          const catB = String(b.categories?.name_en || "").toLowerCase();
          const catCmp = catA.localeCompare(catB);
          if (catCmp !== 0) return catCmp;
          return String(a.title_en || "").localeCompare(String(b.title_en || ""));
        });
        break;
      case "price-asc":
        list.sort((a, b) => Number(a.base_price) - Number(b.base_price));
        break;
      case "price-desc":
        list.sort((a, b) => Number(b.base_price) - Number(a.base_price));
        break;
      case "stock":
        list.sort((a, b) => {
          const sA = (a.product_variants || []).reduce((acc: number, v: any) => acc + (Number(v.stock_quantity) || 0), 0);
          const sB = (b.product_variants || []).reduce((acc: number, v: any) => acc + (Number(v.stock_quantity) || 0), 0);
          return sA - sB;
        });
        break;
      case "oldest":
        list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case "newest":
      default:
        list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
    }

    return list;
  }, [products, searchTerm, categoryFilter, statusFilter, stockFilter, sortBy]);

  // Toggle Visibility
  const toggleVisibility = async (p: any) => {
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !p.is_active }),
      });
      if (res.ok) {
        onRefresh();
      }
    } catch {
      // silent
    }
  };

  // Delete product with confirmation
  const handleDeleteProduct = async (p: any) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${p.title_en}"?\nThis action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ text: `Product "${p.title_en}" deleted.` });
        onRefresh();
      } else {
        setMsg({ text: data.message || "Failed to delete product.", error: true });
      }
    } catch {
      setMsg({ text: "Network error deleting product.", error: true });
    }
  };

  // Quick Edit handlers
  const startQuickEdit = (p: any) => {
    setQuickEditingId(p.id);
    setQuickPrice(Number(p.base_price) || 0);
    const sum = (p.product_variants || []).reduce(
      (acc: number, v: any) => acc + (Number(v.stock_quantity) || 0),
      0
    );
    setQuickStock(sum);
  };

  const saveQuickEdit = async (p: any) => {
    setIsSavingQuick(true);
    try {
      // Update price on product and its variants
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: [
            {
              id: p.id,
              base_price: quickPrice,
              variants: (p.product_variants || []).map((v: any, idx: number) => ({
                id: v.id,
                price: quickPrice,
                stock_quantity: idx === 0 ? quickStock : v.stock_quantity,
              })),
            },
          ],
        }),
      });

      if (res.ok) {
        setQuickEditingId(null);
        onRefresh();
      }
    } catch {
      // silent
    } finally {
      setIsSavingQuick(false);
    }
  };

  // Safe Catalog Import Preview
  const openImportPreview = async () => {
    setIsImporting(true);
    setImportStatusMsg(null);
    try {
      const res = await fetch("/api/admin/import-local");
      const data = await res.json();
      if (res.ok && data.success) {
        setImportPreview(data);
        setShowImportModal(true);
      }
    } catch {
      // silent
    } finally {
      setIsImporting(false);
    }
  };

  const executeImport = async () => {
    setIsImporting(true);
    setImportStatusMsg(null);
    try {
      const res = await fetch("/api/admin/import-local", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setImportStatusMsg(data.message);
        onRefresh();
      } else {
        setImportStatusMsg(data.message || "Failed to import catalog.");
      }
    } catch {
      setImportStatusMsg("Network error during import.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#77786F]">Total Products</p>
          <p className="text-2xl font-bold font-serif-heading text-[#292B26] mt-1">{metrics.totalProducts}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Published</p>
          <p className="text-2xl font-bold font-serif-heading text-emerald-800 mt-1">{metrics.published}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Hidden / Draft</p>
          <p className="text-2xl font-bold font-serif-heading text-gray-700 mt-1">{metrics.hidden}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#465137]">Total Units</p>
          <p className="text-2xl font-bold font-serif-heading text-[#68734B] mt-1">{metrics.totalStock}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Low Stock (≤3)</p>
          <p className="text-2xl font-bold font-serif-heading text-amber-700 mt-1">{metrics.lowStock}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-600">Out of Stock</p>
          <p className="text-2xl font-bold font-serif-heading text-red-700 mt-1">{metrics.outOfStock}</p>
        </div>
      </div>

      {/* Action Header and Search Bar */}
      <div className="bg-white p-5 rounded-2xl border border-[#D7C5A5]/40 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#77786F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by title, slug, or SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full border border-[#D7C5A5]/60 focus:border-[#68734B] focus:outline-hidden bg-[#FAF7F2]/40"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={openImportPreview}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D7C5A5] hover:bg-[#FAF7F2] text-xs font-semibold text-[#465137] transition-colors"
            >
              <DownloadCloud className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Import Existing 13 Products</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="p-2.5 rounded-full border border-[#D7C5A5]/60 hover:bg-[#FAF7F2] text-[#465137]"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setIsModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#D7C5A5]/20 text-xs">
          <div className="flex items-center gap-1.5 text-[#77786F]">
            <Filter className="w-3.5 h-3.5" />
            <span className="font-semibold text-[11px] uppercase">Filter:</span>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white font-medium"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_en}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white font-medium"
          >
            <option value="all">All Status</option>
            <option value="published">Published Only</option>
            <option value="hidden">Hidden Only</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white font-medium"
          >
            <option value="all">All Stock Levels</option>
            <option value="low">Low Stock (≤3)</option>
            <option value="out">Out of Stock (0)</option>
          </select>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-[#77786F]">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white font-medium"
            >
              <option value="category-alpha">Category &amp; A–Z</option>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="stock">Stock Level</option>
            </select>
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold ${
            msg.error ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Product Table */}
      <div className="bg-white rounded-2xl border border-[#D7C5A5]/40 shadow-xs overflow-hidden">
        {filteredProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#292B26]">
              <thead className="bg-[#FAF7F2] border-b border-[#D7C5A5]/30 uppercase tracking-wider text-[11px] font-bold text-[#465137]">
                <tr>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Price (BDT)</th>
                  <th className="px-4 py-3.5">Variants</th>
                  <th className="px-4 py-3.5">Total Stock</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7C5A5]/20">
                {filteredProducts.map((p) => {
                  const isQuick = quickEditingId === p.id;
                  const totalStock = (p.product_variants || []).reduce(
                    (acc: number, v: any) => acc + (Number(v.stock_quantity) || 0),
                    0
                  );
                  const mainImg = p.images?.[0] || "/images/categories/ready-to-wear.jpg";

                  return (
                    <tr key={p.id} className="hover:bg-[#FAF7F2]/40 transition-colors">
                      {/* Product Thumbnail and Title */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-14 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
                            <Image
                              src={mainImg}
                              alt={p.title_en}
                              fill
                              unoptimized={mainImg.startsWith("http")}
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-semibold text-xs text-[#292B26] line-clamp-1">{p.title_en}</p>
                            <p className="text-[11px] text-[#77786F] line-clamp-1">{p.title_bn}</p>
                            <span className="font-mono text-[10px] text-gray-400">{p.sku || p.slug}</span>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-md bg-[#FAF7F2] border border-[#D7C5A5]/40 text-[11px] font-medium text-[#465137]">
                          {p.categories?.name_en || "General"}
                        </span>
                      </td>

                      {/* Price (Quick Editable) */}
                      <td className="px-4 py-3.5">
                        {isQuick ? (
                          <input
                            type="number"
                            min="0"
                            value={quickPrice}
                            onChange={(e) => setQuickPrice(Number(e.target.value))}
                            className="w-20 px-2 py-1 text-xs font-bold border border-[#68734B] rounded-md bg-white"
                          />
                        ) : (
                          <div>
                            <span className="font-bold text-xs text-[#292B26]">৳{p.base_price}</span>
                            {p.discount_price && (
                              <span className="text-[10px] text-gray-400 line-through ml-1.5">৳{p.discount_price}</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Variants Count */}
                      <td className="px-4 py-3.5">
                        <span className="text-[11px] font-medium text-[#77786F]">
                          {p.product_variants?.length || 1} option(s)
                        </span>
                      </td>

                      {/* Stock (Quick Editable) */}
                      <td className="px-4 py-3.5">
                        {isQuick ? (
                          <input
                            type="number"
                            min="0"
                            value={quickStock}
                            onChange={(e) => setQuickStock(Number(e.target.value))}
                            className="w-16 px-2 py-1 text-xs font-bold border border-[#68734B] rounded-md bg-white"
                          />
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              totalStock === 0
                                ? "bg-red-100 text-red-700"
                                : totalStock <= 3
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {totalStock === 0 ? "Out of Stock" : `${totalStock} in stock`}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleVisibility(p)}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                            p.is_active
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {p.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{p.is_active ? "Published" : "Hidden"}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        {isQuick ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveQuickEdit(p)}
                              disabled={isSavingQuick}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg"
                              title="Save"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickEditingId(null)}
                              className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"
                              title="Cancel"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => startQuickEdit(p)}
                              className="px-2 py-1 rounded border border-[#D7C5A5] hover:bg-[#FAF7F2] text-[10px] font-semibold text-[#465137]"
                              title="Quick Edit Price and Stock"
                            >
                              Quick Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setIsModalOpen(true);
                              }}
                              className="p-1.5 text-[#68734B] hover:text-[#465137] rounded-lg hover:bg-[#FAF7F2]"
                              title="Full Edit"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                              title="Delete Product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center space-y-3">
            <Package className="w-12 h-12 text-[#D7C5A5] mx-auto" />
            <h3 className="font-serif-heading font-semibold text-base text-[#292B26]">No products found</h3>
            <p className="text-xs text-[#77786F] max-w-sm mx-auto">
              {products.length === 0
                ? "Your database currently has no products. You can add a new product or safely import the 13 local products."
                : "No products matched your search or filters."}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={openImportPreview}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#68734B] text-white text-xs font-bold shadow-xs hover:bg-[#465137]"
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Import 13 Local Products</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <ProductFormModal
          product={editingProduct}
          categories={categories}
          onClose={() => setIsModalOpen(false)}
          onSaved={() => {
            setIsModalOpen(false);
            onRefresh();
          }}
        />
      )}

      {/* Safe Catalog Import Preview Modal */}
      {showImportModal && importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-[#D7C5A5]/60 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#D7C5A5]/30 pb-3">
              <div>
                <h3 className="font-serif-heading font-bold text-lg text-[#292B26]">
                  Safe Catalog Migration Preview
                </h3>
                <p className="text-xs text-[#77786F]">
                  Import your 13 existing local products into Supabase so you can edit them without touching code.
                </p>
              </div>
              <button type="button" onClick={() => setShowImportModal(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 bg-[#FAF7F2] p-3 rounded-xl border border-[#D7C5A5]/30 text-xs">
              <div>
                <span className="text-[10px] text-gray-500 uppercase font-bold">Total In Code</span>
                <p className="font-bold text-base text-[#292B26]">{importPreview.totalLocal}</p>
              </div>
              <div>
                <span className="text-[10px] text-emerald-700 uppercase font-bold">Already Imported</span>
                <p className="font-bold text-base text-emerald-800">{importPreview.alreadyImported}</p>
              </div>
              <div>
                <span className="text-[10px] text-amber-700 uppercase font-bold">Ready to Import</span>
                <p className="font-bold text-base text-amber-800">{importPreview.readyToImport}</p>
              </div>
            </div>

            {importStatusMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded-xl font-semibold">
                {importStatusMsg}
              </div>
            )}

            {/* Product list preview */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-64">
              {importPreview.items.map((item: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-[#D7C5A5]/30 text-xs bg-white"
                >
                  <div>
                    <p className="font-semibold text-[#292B26]">{item.title_en}</p>
                    <span className="font-mono text-[10px] text-[#77786F]">
                      ৳{item.price} • {item.variantsCount} variants • {item.imagesCount} photos
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.alreadyInDb ? "bg-gray-100 text-gray-600" : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {item.alreadyInDb ? "Already in DB" : "Ready"}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#D7C5A5]/30">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-full border border-[#D7C5A5] text-xs font-semibold text-gray-600"
              >
                Close
              </button>
              <button
                type="button"
                onClick={executeImport}
                disabled={isImporting || importPreview.readyToImport === 0}
                className="px-6 py-2 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-bold shadow-xs disabled:opacity-40"
              >
                {isImporting ? "Importing..." : `Import ${importPreview.readyToImport} Products Now`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
