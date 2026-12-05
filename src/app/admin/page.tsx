"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Package,
  Users,
  TrendingUp,
  Clock,
  Phone,
  Search,
  ArrowUpRight,
  Lock,
  LogOut,
  RefreshCw,
  KeyRound,
  Check,
  MapPin,
  ExternalLink,
  Layers,
  FolderTree,
  Boxes,
  ShoppingBag,
  Trash2,
  FileText,
  Pencil,
} from "lucide-react";
import { ProductManagement } from "@/components/admin/ProductManagement";
import { CategoryManagement } from "@/components/admin/CategoryManagement";
import { InventoryDashboard } from "@/components/admin/InventoryDashboard";
import { ManualOrderModal } from "@/components/admin/ManualOrderModal";
import { InvoiceModal } from "@/components/admin/InvoiceModal";
import { EditOrderModal } from "@/components/admin/EditOrderModal";

export default function AdminDashboardPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Active Tab: "orders" | "products" | "categories" | "inventory"
  const [activeTab, setActiveTabState] = useState<"orders" | "products" | "categories" | "inventory">("orders");

  const setActiveTab = (tab: "orders" | "products" | "categories" | "inventory") => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("explode_admin_active_tab", tab);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedTab = sessionStorage.getItem("explode_admin_active_tab") as
        | "orders"
        | "products"
        | "categories"
        | "inventory"
        | null;
      if (savedTab && ["orders", "products", "categories", "inventory"].includes(savedTab)) {
        setActiveTabState(savedTab);
      }
    }
  }, []);

  // Change password modal state
  const [showChangePassModal, setShowChangePassModal] = useState(false);
  const [currentPassInput, setCurrentPassInput] = useState("");
  const [newPassInput, setNewPassInput] = useState("");
  const [confirmPassInput, setConfirmPassInput] = useState("");
  const [changePassMsg, setChangePassMsg] = useState({ text: "", isError: false });

  // Data states
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [showExitToast, setShowExitToast] = useState(false);

  // Orders Search and Filter
  const [orderSearchTerm, setOrderSearchTerm] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [showManualOrderModal, setShowManualOrderModal] = useState(false);
  const [visibleOrdersCount, setVisibleOrdersCount] = useState(25);
  const [invoiceOrder, setInvoiceOrder] = useState<any | null>(null);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [steadfastBusyId, setSteadfastBusyId] = useState<string | null>(null);
  const [verifiedPaidInputs, setVerifiedPaidInputs] = useState<{ [orderId: string]: string }>({});

  const handleConfirmAndBook = async (orderId: string) => {
    setSteadfastBusyId(orderId);
    try {
      const paidVal = verifiedPaidInputs[orderId];
      const res = await fetch("/api/admin/steadfast/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          verifiedPaidAmount: paidVal !== undefined && paidVal !== "" ? Number(paidVal) : undefined,
        }),
      });
      await res.json();
      await fetchLiveOrders();
    } catch (err) {
      console.error("Confirm and book failed:", err);
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleRetrySteadfast = async (orderId: string) => {
    setSteadfastBusyId(orderId);
    try {
      await fetch("/api/admin/steadfast/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      await fetchLiveOrders();
    } catch (err) {
      console.error("Retry failed:", err);
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleCheckSteadfastStatus = async (orderId: string) => {
    setSteadfastBusyId(orderId);
    try {
      await fetch(`/api/admin/steadfast/status?orderId=${encodeURIComponent(orderId)}`);
      await fetchLiveOrders();
    } catch (err) {
      console.error("Status check failed:", err);
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string, orderNumber: string) => {
    if (!confirm(`Are you sure you want to permanently delete order ${orderNumber}?`)) return;
    setSteadfastBusyId(orderId);
    try {
      const res = await fetch(`/api/orders?orderId=${encodeURIComponent(orderId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchLiveOrders();
      }
    } catch (err) {
      console.error("Delete order failed:", err);
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const fetchLiveOrders = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/orders");
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error("Failed to fetch live orders:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const fetchProductsAndCategories = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/admin/categories"),
      ]);
      const prodData = await prodRes.json();
      const catData = await catRes.json();

      if (prodData.success && Array.isArray(prodData.products)) {
        setProducts(prodData.products);
      }
      if (catData.success && Array.isArray(catData.categories)) {
        setCategories(catData.categories);
      }
    } catch (err) {
      console.error("Failed to load products/categories:", err);
    }
  }, []);

  useEffect(() => {
    const savedAuth = sessionStorage.getItem("explode_admin_session");
    if (savedAuth === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchLiveOrders();
      fetchProductsAndCategories();
    }
  }, [isAuthenticated, fetchLiveOrders, fetchProductsAndCategories]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsAuthenticated(true);
        sessionStorage.setItem("explode_admin_session", "true");
        setErrorMsg("");
      } else {
        setErrorMsg(data.message || "Incorrect admin passcode. Access denied.");
      }
    } catch {
      setErrorMsg("Network error connecting to verification server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // silent
    }
    sessionStorage.removeItem("explode_admin_session");
    setIsAuthenticated(false);
    setPasscode("");
    setShowExitToast(true);
    setTimeout(() => setShowExitToast(false), 3000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePassMsg({ text: "", isError: false });

    if (newPassInput !== confirmPassInput) {
      setChangePassMsg({ text: "New passcodes do not match.", isError: true });
      return;
    }

    try {
      const res = await fetch("/api/admin/change-passcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPasscode: currentPassInput.trim(),
          newPasscode: newPassInput.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setChangePassMsg({ text: "Passcode updated successfully!", isError: false });
        setTimeout(() => {
          setShowChangePassModal(false);
          setCurrentPassInput("");
          setNewPassInput("");
          setConfirmPassInput("");
          setChangePassMsg({ text: "", isError: false });
        }, 1500);
      } else {
        setChangePassMsg({ text: data.message || "Failed to change passcode", isError: true });
      }
    } catch {
      setChangePassMsg({ text: "Network error", isError: true });
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const appliedStatus = data.fallbackStatus || newStatus;
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: appliedStatus } : o))
        );
      } else {
        alert(data.message || "Failed to update order status");
      }
    } catch (err) {
      console.error("Failed to update status:", err);
      alert("Network error while updating order status");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        {showExitToast && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#465137] text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-2.5 animate-in slide-in-from-top-4 duration-300">
            <Check className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold">You have been locked out safely. Goodbye!</span>
          </div>
        )}

        <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#D7C5A5]/60 shadow-xl text-center space-y-6">
          <div className="w-14 h-14 bg-[#465137]/10 text-[#465137] rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>

          <div>
            <h1 className="font-serif font-bold text-2xl text-[#292B26]">Admin Security Gate</h1>
            <p className="text-xs text-[#77786F] mt-1">Restricted portal for EXPLODE management only.</p>
          </div>

          <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
            <div>
              <input
                type="text"
                placeholder="Enter Admin Passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                name="admin_pin_entry"
                style={{ WebkitTextSecurity: "disc" } as any}
                autoFocus
                className="w-full text-center tracking-widest text-lg font-mono py-3 px-4 bg-[#FAF7F2] border border-[#D7C5A5] rounded-2xl focus:outline-hidden focus:border-[#465137] text-[#292B26]"
              />
              {errorMsg && <p className="text-xs text-red-600 mt-2 font-medium">{errorMsg}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading || !passcode}
              className="w-full py-3.5 bg-[#465137] hover:bg-[#68734B] text-white rounded-full font-bold text-xs uppercase tracking-wider transition-colors shadow-md disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? "Verifying..." : "Unlock Dashboard"}
            </button>
          </form>

          <div className="pt-2">
            <Link href="/en" className="text-xs text-[#77786F] hover:text-[#292B26] transition-colors underline">
              ← Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Filtered orders list
  const filteredOrders = orders.filter((order) => {
    const custName = order.customer?.full_name || order.delivery_address?.full_name || "";
    const custPhone = order.customer?.canonical_phone || order.delivery_address?.phone || "";
    const orderNum = order.order_number || "";

    const matchesSearch =
      orderNum.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
      custName.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
      custPhone.includes(orderSearchTerm);

    const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalDeliveredRevenue = orders
    .filter((o) => o.status === "delivered" || o.status === "partial_delivered")
    .reduce((sum, o) => {
      const isPartial = o.status === "partial_delivered" || o.delivery_address?.is_partial_delivered;
      if (isPartial) {
        const partialAmt = Number(o.delivery_address?.partial_delivered_amount || o.verified_paid_amount || 0);
        return sum + partialAmt;
      }
      return sum + (Number(o.total_amount) || 0);
    }, 0);

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const uniqueCustomersCount = new Set(
    orders.map((o) => o.customer?.canonical_phone || o.delivery_address?.phone).filter(Boolean)
  ).size;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#292B26]">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-[#465137] text-white px-4 sm:px-8 py-3.5 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-serif font-black tracking-widest text-lg text-[#FAF7F2]">EXPLODE</span>
            <span className="bg-[#D7C5A5] text-[#292B26] text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-widest">
              Ecommerce Backend
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => {
                fetchLiveOrders();
                fetchProductsAndCategories();
              }}
              disabled={isRefreshing}
              className="text-[#D7C5A5] hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer font-medium bg-white/10 px-3 py-1.5 rounded-full"
              title="Refresh Data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={() => setShowChangePassModal(true)}
              className="text-[#D7C5A5] hover:text-white transition-colors flex items-center gap-1 cursor-pointer font-medium bg-white/10 px-3 py-1.5 rounded-full"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Change Passcode</span>
            </button>
            <span className="text-[#D7C5A5]/40">|</span>
            <Link
              href="/en"
              target="_blank"
              className="text-[#FAF7F2]/80 hover:text-white transition-colors flex items-center gap-1"
            >
              <span>Storefront</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-[#D7C5A5]/40">|</span>
            <button
              onClick={handleLogout}
              className="text-red-300 hover:text-red-100 transition-colors flex items-center gap-1 cursor-pointer font-medium"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 p-1.5 bg-white rounded-2xl border border-[#D7C5A5]/40 shadow-xs max-w-fit overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "orders"
                ? "bg-[#68734B] text-white shadow-xs"
                : "text-[#77786F] hover:text-[#292B26] hover:bg-[#FAF7F2]"
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Customer Orders ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "products"
                ? "bg-[#68734B] text-white shadow-xs"
                : "text-[#77786F] hover:text-[#292B26] hover:bg-[#FAF7F2]"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Products and Catalogue ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "categories"
                ? "bg-[#68734B] text-white shadow-xs"
                : "text-[#77786F] hover:text-[#292B26] hover:bg-[#FAF7F2]"
            }`}
          >
            <FolderTree className="w-4 h-4" />
            <span>Categories ({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("inventory")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "inventory"
                ? "bg-[#68734B] text-white shadow-xs"
                : "text-[#77786F] hover:text-[#292B26] hover:bg-[#FAF7F2]"
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>Variant Inventory</span>
          </button>
        </div>

        {/* TAB 1: ORDERS */}
        {activeTab === "orders" && (
          <div className="space-y-8 animate-in fade-in duration-150">
            {/* Analytics KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="bg-white p-5 rounded-2xl border border-[#D7C5A5]/50 shadow-xs">
                <div className="flex items-center justify-between text-[#77786F] text-xs">
                  <span>Delivered Revenue</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-[#465137] mt-2">
                  ৳ {totalDeliveredRevenue.toLocaleString()}
                </p>
                <span className="text-[11px] text-[#77786F]">From completed orders</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#D7C5A5]/50 shadow-xs">
                <div className="flex items-center justify-between text-[#77786F] text-xs">
                  <span>Pending Orders</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-2">{pendingCount}</p>
                <span className="text-[11px] text-[#77786F]">Awaiting dispatch</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#D7C5A5]/50 shadow-xs">
                <div className="flex items-center justify-between text-[#77786F] text-xs">
                  <span>Total Orders</span>
                  <Package className="w-4 h-4 text-[#68734B]" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-[#292B26] mt-2">{orders.length}</p>
                <span className="text-[11px] text-emerald-600">Live in Supabase</span>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#D7C5A5]/50 shadow-xs">
                <div className="flex items-center justify-between text-[#77786F] text-xs">
                  <span>Total Customers</span>
                  <Users className="w-4 h-4 text-[#68734B]" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-[#292B26] mt-2">{uniqueCustomersCount}</p>
                <span className="text-[11px] text-[#77786F]">Unique buyer profiles</span>
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-3xl border border-[#D7C5A5]/50 shadow-xs overflow-hidden">
              <div className="p-6 border-b border-[#D7C5A5]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif font-bold text-lg text-[#292B26]">Orders List</h2>
                  <p className="text-xs text-[#77786F]">
                    Customer orders appear here the moment they place them on the website.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (products.length === 0) fetchProductsAndCategories();
                      setShowManualOrderModal(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#465137] hover:bg-[#68734B] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>+ Create Manual Order</span>
                  </button>

                  <div className="relative">
                    <Search className="w-4 h-4 text-[#77786F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search customer, phone, order ID..."
                      value={orderSearchTerm}
                      onChange={(e) => setOrderSearchTerm(e.target.value)}
                      className="bg-[#FAF7F2] border border-[#D7C5A5]/60 rounded-full pl-9 pr-4 py-1.5 text-xs text-[#292B26] focus:outline-hidden focus:border-[#68734B]"
                    />
                  </div>

                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="bg-[#FAF7F2] border border-[#D7C5A5]/60 rounded-full px-3 py-1.5 text-xs text-[#292B26] focus:outline-hidden font-medium"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="partial_delivered">Partial Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <Package className="w-10 h-10 text-[#D7C5A5] mx-auto" />
                  <p className="text-sm font-semibold text-[#292B26]">No orders found</p>
                  <p className="text-xs text-[#77786F]">Try adjusting your search query or filter.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F2] uppercase tracking-wider text-[11px] font-bold text-[#465137] border-b border-[#D7C5A5]/30">
                      <tr>
                        <th className="px-6 py-3.5">Order / Date</th>
                        <th className="px-6 py-3.5">Customer / Contact</th>
                        <th className="px-6 py-3.5">Items</th>
                        <th className="px-6 py-3.5">Total (BDT)</th>
                        <th className="px-6 py-3.5">Payment</th>
                        <th className="px-6 py-3.5">Status</th>
                        <th className="px-6 py-3.5">Steadfast Courier</th>
                        <th className="px-4 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D7C5A5]/20">
                      {filteredOrders.slice(0, visibleOrdersCount).map((order) => {
                        const customer = order.customer;
                        const addr = order.delivery_address || {};
                        const dateStr = new Date(order.created_at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        });

                        return (
                          <tr key={order.id} className="hover:bg-[#FAF7F2]/40 transition-colors">
                            <td className="px-6 py-4 font-mono">
                              <span className="font-bold text-[#465137]">{order.order_number}</span>
                              <span className="block text-[11px] text-[#77786F] font-sans mt-0.5">
                                {dateStr}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              <span className="font-semibold text-[#292B26] block">
                                {customer?.full_name || addr.full_name || "Guest Customer"}
                              </span>
                              <a
                                href={`tel:${customer?.canonical_phone || addr.phone}`}
                                className="text-[#68734B] text-[11px] hover:underline flex items-center gap-1 mt-0.5"
                              >
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{customer?.canonical_phone || addr.phone}</span>
                              </a>
                              {addr.address && (
                                <p className="text-[11px] text-[#77786F] flex items-center gap-1 mt-0.5 line-clamp-1">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span>{addr.address}, {addr.city_area || addr.district}</span>
                                </p>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              <div className="space-y-1">
                                {(order.items || order.order_items || []).map((item: any) => (
                                  <div key={item.id} className="text-[11px]">
                                    <span className="font-medium text-[#292B26]">{item.snapshot_title}</span>
                                    <span className="text-[#77786F] ml-1">
                                      ({item.snapshot_color || "Standard"}{item.snapshot_size ? ` - ${item.snapshot_size}` : ""}) × {item.quantity}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>

                            <td className="px-6 py-4 font-bold text-sm text-[#465137]">
                              {(() => {
                                const isPartial =
                                  order.status === "partial_delivered" || order.delivery_address?.is_partial_delivered;
                                const partialAmt = Number(order.delivery_address?.partial_delivered_amount || 0);
                                if (isPartial && partialAmt > 0) {
                                  return (
                                    <div>
                                      <span>৳ {partialAmt.toLocaleString()}</span>
                                      <span className="block text-[10px] font-normal text-[#77786F] line-through">
                                        ৳ {order.total_amount?.toLocaleString()}
                                      </span>
                                    </div>
                                  );
                                }
                                return <>৳ {order.total_amount?.toLocaleString()}</>;
                              })()}
                            </td>

                            <td className="px-6 py-4">
                              <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#D7C5A5]/60">
                                {order.payment_method || "COD"}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              {(() => {
                                const displayStatus = order.delivery_address?.is_partial_delivered
                                  ? "partial_delivered"
                                  : order.status;
                                return (
                              <select
                                value={displayStatus}
                                onChange={(e) => handleStatusChange(order.id, e.target.value)}
                                className={`text-[11px] font-bold rounded-full px-2.5 py-1 border transition-colors cursor-pointer ${
                                  displayStatus === "delivered"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                    : displayStatus === "partial_delivered"
                                    ? "bg-teal-50 text-teal-800 border-teal-300"
                                    : displayStatus === "pending"
                                    ? "bg-amber-50 text-amber-800 border-amber-300"
                                    : displayStatus === "cancelled"
                                    ? "bg-red-50 text-red-800 border-red-300"
                                    : "bg-blue-50 text-blue-800 border-blue-300"
                                }`}
                              >
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="processing">Processing</option>
                                <option value="shipped">Shipped</option>
                                <option value="delivered">Delivered</option>
                                <option value="partial_delivered">Partial Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                                );
                              })()}
                            </td>

                            {/* Steadfast Courier Column */}
                            <td className="px-6 py-4 min-w-[210px]">
                              {order.steadfast_consignment_id || order.steadfast_status ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                                      {order.steadfast_status || "in_review"}
                                    </span>
                                    {order.steadfast_consignment_id && (
                                      <span className="text-[10px] font-mono text-[#77786F]">
                                        CID: {order.steadfast_consignment_id}
                                      </span>
                                    )}
                                  </div>

                                  {order.steadfast_tracking_link ? (
                                    <a
                                      href={order.steadfast_tracking_link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#465137] hover:underline"
                                    >
                                      <span>Track: {order.steadfast_tracking_code || "Link"}</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  ) : (
                                    <span className="block text-[10px] text-[#77786F] italic">
                                      Synced via invoice (see Steadfast Portal)
                                    </span>
                                  )}

                                  <button
                                    type="button"
                                    disabled={steadfastBusyId === order.id}
                                    onClick={() => handleCheckSteadfastStatus(order.id)}
                                    className="block px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#D7C5A5] text-[10px] font-semibold text-[#465137] hover:bg-white disabled:opacity-50 cursor-pointer"
                                  >
                                    {steadfastBusyId === order.id ? "Checking..." : "Check Status"}
                                  </button>
                                </div>
                              ) : order.steadfast_error ? (
                                <div className="space-y-1.5">
                                  <p className="text-[10px] text-red-600 font-medium leading-snug">
                                    {order.steadfast_error}
                                  </p>
                                  <button
                                    type="button"
                                    disabled={steadfastBusyId === order.id}
                                    onClick={() => handleRetrySteadfast(order.id)}
                                    className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    {steadfastBusyId === order.id ? "Retrying..." : "Retry"}
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      min="0"
                                      placeholder={`Paid (৳${order.verified_paid_amount || 0})`}
                                      value={verifiedPaidInputs[order.id] ?? ""}
                                      onChange={(e) =>
                                        setVerifiedPaidInputs((prev) => ({
                                          ...prev,
                                          [order.id]: e.target.value,
                                        }))
                                      }
                                      className="w-24 px-2 py-1 rounded-lg border border-[#D7C5A5] text-[10px] bg-white"
                                      title="Verified Paid / Advance Amount (BDT)"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={steadfastBusyId === order.id}
                                    onClick={() => handleConfirmAndBook(order.id)}
                                    className="px-3 py-1.5 rounded-full bg-[#465137] hover:bg-[#68734B] text-white text-[10px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    {steadfastBusyId === order.id ? "Booking..." : "Confirm and Book Parcel"}
                                  </button>
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingOrder(order)}
                                  className="p-2 rounded-full text-[#465137] hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                                  title="Edit Customer and Amount"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInvoiceOrder(order)}
                                  className="p-2 rounded-full text-[#465137] hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                                  title="Invoice and Send to WhatsApp"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={steadfastBusyId === order.id}
                                  onClick={() => handleDeleteOrder(order.id, order.order_number)}
                                  className="p-2 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40 cursor-pointer"
                                  title="Delete Order"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {filteredOrders.length > visibleOrdersCount && (
                <div className="px-6 py-4 border-t border-[#D7C5A5]/30 flex items-center justify-between bg-[#FAF7F2]/50">
                  <span className="text-xs text-[#77786F]">
                    Showing {visibleOrdersCount} of {filteredOrders.length} orders
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleOrdersCount((c) => c + 25)}
                      className="px-4 py-1.5 rounded-full bg-[#465137] hover:bg-[#68734B] text-white text-xs font-semibold transition-colors"
                    >
                      Load 25 More
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleOrdersCount(filteredOrders.length)}
                      className="px-4 py-1.5 rounded-full border border-[#D7C5A5] bg-white hover:bg-[#FAF7F2] text-[#465137] text-xs font-semibold transition-colors"
                    >
                      Show All ({filteredOrders.length})
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS */}
        {activeTab === "products" && (
          <div className="animate-in fade-in duration-150">
            <ProductManagement
              products={products}
              categories={categories}
              onRefresh={fetchProductsAndCategories}
            />
          </div>
        )}

        {/* TAB 3: CATEGORIES */}
        {activeTab === "categories" && (
          <div className="animate-in fade-in duration-150">
            <CategoryManagement
              categories={categories}
              onRefresh={fetchProductsAndCategories}
            />
          </div>
        )}

        {/* TAB 4: INVENTORY */}
        {activeTab === "inventory" && (
          <div className="animate-in fade-in duration-150">
            <InventoryDashboard
              products={products}
              onRefresh={fetchProductsAndCategories}
            />
          </div>
        )}
      </main>

      {/* Change Passcode Modal */}
      {showChangePassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-xl border border-[#D7C5A5]/60 space-y-4">
            <h3 className="font-serif font-bold text-base text-[#292B26]">Change Admin Passcode</h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#465137] block mb-1">Current Passcode</label>
                <input
                  type="password"
                  required
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#D7C5A5]/60 rounded-xl px-3.5 py-2 text-xs text-[#292B26]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#465137] block mb-1">New Passcode</label>
                <input
                  type="password"
                  required
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#D7C5A5]/60 rounded-xl px-3.5 py-2 text-xs text-[#292B26]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#465137] block mb-1">Confirm New Passcode</label>
                <input
                  type="password"
                  required
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#D7C5A5]/60 rounded-xl px-3.5 py-2 text-xs text-[#292B26]"
                />
              </div>

              {changePassMsg.text && (
                <p className={`text-xs font-medium ${changePassMsg.isError ? "text-red-600" : "text-emerald-600"}`}>
                  {changePassMsg.text}
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangePassModal(false)}
                  className="flex-1 py-2.5 px-4 bg-gray-100 text-[#77786F] rounded-full text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 bg-[#68734B] hover:bg-[#465137] text-white rounded-full text-xs font-bold"
                >
                  Save Passcode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Order Creation Modal */}
      {showManualOrderModal && (
        <ManualOrderModal
          products={products}
          onClose={() => setShowManualOrderModal(false)}
          onOrderCreated={() => {
            fetchLiveOrders();
            fetchProductsAndCategories();
          }}
        />
      )}

      {/* Invoice and WhatsApp Modal */}
      {invoiceOrder && (
        <InvoiceModal
          order={invoiceOrder}
          products={products}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {/* Edit Order Modal */}
      {editingOrder && (
        <EditOrderModal
          order={editingOrder}
          products={products}
          onClose={() => setEditingOrder(null)}
          onSaved={() => {
            fetchLiveOrders();
            fetchProductsAndCategories();
          }}
        />
      )}
    </div>
  );
}
