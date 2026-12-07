"use client";

import React, { useState } from "react";
import { X, Check, User, DollarSign, ShoppingBag, Plus, Trash2 } from "lucide-react";
import { applyCategoryDiscount } from "@/lib/discounts";

interface EditOrderModalProps {
  order: any;
  products?: any[];
  onClose: () => void;
  onSaved: () => void;
}

export const EditOrderModal: React.FC<EditOrderModalProps> = ({
  order,
  products = [],
  onClose,
  onSaved,
}) => {
  const customer = order.customer || {};
  const addr = order.delivery_address || {};

  const [customerName, setCustomerName] = useState(
    customer.full_name || addr.full_name || ""
  );
  const [phone, setPhone] = useState(
    customer.canonical_phone || addr.phone || ""
  );
  const [district, setDistrict] = useState(addr.district || "");
  const [cityArea, setCityArea] = useState(addr.city_area || "");
  const [address, setAddress] = useState(addr.address || "");
  const [deliveryNotes, setDeliveryNotes] = useState(
    addr.delivery_instructions || ""
  );

  const [subtotal, setSubtotal] = useState<number>(Number(order.subtotal) || 0);
  const [shippingFee, setShippingFee] = useState<number>(
    Number(order.shipping_fee) || 0
  );
  const [discountAmount, setDiscountAmount] = useState<number>(
    Number(order.discount_amount) || 0
  );
  const [totalAmount, setTotalAmount] = useState<number>(
    Number(order.total_amount) || 0
  );
  const [verifiedPaidAmount, setVerifiedPaidAmount] = useState<number>(
    Number(order.verified_paid_amount) || 0
  );
  const [paymentStatus, setPaymentStatus] = useState<string>(
    order.payment_status || "unpaid"
  );
  const [steadfastConsignmentId, setSteadfastConsignmentId] = useState<string>(
    order.steadfast_consignment_id ? String(order.steadfast_consignment_id) : ""
  );
  const [steadfastTrackingCode, setSteadfastTrackingCode] = useState<string>(
    order.steadfast_tracking_code || ""
  );
  const [steadfastTrackingLink, setSteadfastTrackingLink] = useState<string>(
    order.steadfast_tracking_link || ""
  );
  const [steadfastStatus, setSteadfastStatus] = useState<string>(
    order.steadfast_status || ""
  );
  const [partialDeliveryReason, setPartialDeliveryReason] = useState<string>(
    addr.partial_delivery_reason || ""
  );
  const [partialDeliveredAmount, setPartialDeliveredAmount] = useState<number>(
    Number(addr.partial_delivered_amount) || 0
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [items, setItems] = useState<any[]>(() =>
    (order.items || order.order_items || []).map((it: any) => ({
      id: it.id,
      product_id: it.product_id || null,
      variant_id: it.variant_id || null,
      snapshot_title: it.snapshot_title || "Product",
      snapshot_color: it.snapshot_color || "Default",
      snapshot_size: it.snapshot_size || "Standard",
      snapshot_image: it.snapshot_image || "",
      unit_price: Number(it.unit_price) || 0,
      quantity: Number(it.quantity) || 1,
      line_total: Number(it.line_total) || (Number(it.unit_price) || 0) * (Number(it.quantity) || 1),
    }))
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || "");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [itemQty, setItemQty] = useState<number>(1);

  const activeProduct = products.find((p) => p.id === selectedProductId) || products[0];
  const sizeRank = (s: string | undefined) => {
    const u = String(s || "").trim().toUpperCase();
    const orderMap: Record<string, number> = {
      XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6, "2XL": 6, "3XL": 7,
      "FREE SIZE": 8, FREE: 8, STANDARD: 9,
    };
    return orderMap[u] ?? 99;
  };
  const activeVariants = [...(activeProduct?.variants || activeProduct?.product_variants || [])].sort(
    (a: any, b: any) => {
      const rA = sizeRank(a.size);
      const rB = sizeRank(b.size);
      if (rA !== rB) return rA - rB;
      return String(a.color_en || "").localeCompare(String(b.color_en || ""));
    }
  );

  const recalcTotal = (sub: number, ship: number, disc: number) => {
    setTotalAmount(Math.max(0, sub + ship - disc));
  };

  const syncItemsAndSubtotal = (nextItems: any[]) => {
    setItems(nextItems);
    const nextSub = nextItems.reduce((sum, it) => sum + Number(it.line_total || 0), 0);
    setSubtotal(nextSub);
    recalcTotal(nextSub, shippingFee, discountAmount);
  };

  const handleAddItem = () => {
    if (!activeProduct) return;
    const variant = activeVariants.find((v: any) => v.id === selectedVariantId) || activeVariants[0];
    const stock = Number(variant?.stock ?? variant?.stock_quantity ?? 0);
    if (stock <= 0) {
      setErrorMsg("This variant is out of stock and cannot be added.");
      return;
    }
    if (itemQty > stock) {
      setErrorMsg(`Only ${stock} unit(s) available in stock for this variant.`);
      return;
    }
    setErrorMsg(null);

    let variantImg = activeProduct.images?.[0] || "";
    let cleanColorBn = variant?.color_bn || "";
    if (cleanColorBn.includes("||")) {
      const parts = cleanColorBn.split("||");
      if (parts[1]) variantImg = parts[1];
    } else if (variant?.image) {
      variantImg = variant.image;
    }

    const rawPrice = Number(variant?.price || activeProduct.base_price || activeProduct.price || 0);
    const catSlug = activeProduct.categories?.slug || activeProduct.categorySlug || null;
    const discountedPrice = applyCategoryDiscount(rawPrice, catSlug, activeProduct.slug).price;
    const qty = Math.max(1, itemQty);

    const nextItems = [
      ...items,
      {
        product_id: activeProduct.id,
        variant_id: variant?.id || null,
        snapshot_title: activeProduct.title_en || activeProduct.title?.en || "Product",
        snapshot_color: variant?.color_en || "Default",
        snapshot_size: variant?.size || "Standard",
        snapshot_image: variantImg,
        unit_price: discountedPrice,
        quantity: qty,
        line_total: discountedPrice * qty,
      },
    ];
    syncItemsAndSubtotal(nextItems);
    setItemQty(1);
  };

  const handleRemoveItem = (idx: number) => {
    const nextItems = items.filter((_, i) => i !== idx);
    syncItemsAndSubtotal(nextItems);
  };

  const handleUpdateItemQty = (idx: number, nextQty: number) => {
    const qty = Math.max(1, Math.floor(nextQty || 1));
    const nextItems = items.map((it, i) =>
      i === idx ? { ...it, quantity: qty, line_total: (Number(it.unit_price) || 0) * qty } : it
    );
    syncItemsAndSubtotal(nextItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim()) {
      setErrorMsg("Customer name and phone number are required.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          customerName: customerName.trim(),
          phone: phone.trim(),
          district: district.trim(),
          cityArea: cityArea.trim(),
          address: address.trim(),
          deliveryNotes: deliveryNotes.trim(),
          subtotal: Number(subtotal) || 0,
          shippingFee: Number(shippingFee) || 0,
          discountAmount: Number(discountAmount) || 0,
          totalAmount: Number(totalAmount) || 0,
          verifiedPaidAmount: Number(verifiedPaidAmount) || 0,
          paymentStatus,
          steadfastConsignmentId: steadfastConsignmentId.trim(),
          steadfastTrackingCode: steadfastTrackingCode.trim(),
          steadfastTrackingLink: steadfastTrackingLink.trim(),
          steadfastStatus: steadfastStatus.trim(),
          partialDeliveryReason: partialDeliveryReason.trim(),
          partialDeliveredAmount: Number(partialDeliveredAmount) || 0,
          items,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onSaved();
        onClose();
      } else {
        setErrorMsg(data.message || "Failed to update order.");
      }
    } catch {
      setErrorMsg("Network error updating order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="max-w-xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#D7C5A5] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#D7C5A5]/40 bg-[#FAF7F2] flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#292B26]">
              Edit Order #{order.order_number}
            </h2>
            <p className="text-xs text-[#77786F]">
              Update customer details, delivery address, or order amounts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 text-[#292B26]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs"
        >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Customer Data */}
          <div className="space-y-3">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Customer and Delivery Details</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  District
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  City / Area
                </label>
                <input
                  type="text"
                  value={cityArea}
                  onChange={(e) => setCityArea(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#292B26] mb-1">
                Full Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#292B26] mb-1">
                Delivery Notes
              </label>
              <input
                type="text"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
              />
            </div>
          </div>

          {/* Order Items */}
          {products.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-[#D7C5A5]/30">
              <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#68734B]" />
                <span>Order Items ({items.length})</span>
              </h3>

              {items.length > 0 && (
                <div className="space-y-1.5">
                  {items.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#D7C5A5]/40 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#292B26] truncate">{it.snapshot_title}</p>
                        <p className="text-[11px] text-[#77786F]">
                          {it.snapshot_color} - {it.snapshot_size} × {it.quantity} (৳{it.unit_price})
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center border border-[#D7C5A5] rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, Number(it.quantity) - 1)}
                            className="px-2 py-0.5 text-xs font-bold text-[#465137] hover:bg-[#FAF7F2]"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={it.quantity}
                            onChange={(e) => handleUpdateItemQty(idx, Number(e.target.value))}
                            className="w-10 text-center text-xs font-bold py-0.5 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, Number(it.quantity) + 1)}
                            className="px-2 py-0.5 text-xs font-bold text-[#465137] hover:bg-[#FAF7F2]"
                          >
                            +
                          </button>
                        </div>
                        <span className="font-bold text-[#465137]">৳{it.line_total}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-[#FAF7F2]/60 p-2.5 rounded-xl border border-[#D7C5A5]/40">
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">
                    Add Product
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => {
                      setSelectedProductId(e.target.value);
                      setSelectedVariantId("");
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white text-xs"
                  >
                    {[...products]
                      .sort((a, b) =>
                        String(a.title_en || a.title?.en || "").localeCompare(
                          String(b.title_en || b.title?.en || "")
                        )
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title_en || p.title?.en} (৳{p.base_price || p.price})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">
                    Color / Size Variant
                  </label>
                  <select
                    value={selectedVariantId}
                    onChange={(e) => setSelectedVariantId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white text-xs"
                  >
                    {activeVariants.map((v: any) => {
                      const stock = Number(v.stock ?? v.stock_quantity ?? 0);
                      return (
                        <option key={v.id} value={v.id} disabled={stock <= 0}>
                          {v.color_en || "Default"} - {v.size || "Standard"} (৳{v.price}) [
                          {stock > 0 ? `Stock: ${stock}` : "Out of Stock"}]
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={itemQty}
                    onChange={(e) => setItemQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2 py-1.5 rounded-lg border border-[#D7C5A5] text-xs font-bold text-center bg-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="w-full py-1.5 px-3 bg-[#465137] hover:bg-[#68734B] text-white rounded-lg font-semibold flex items-center justify-center gap-1 text-xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Amounts */}
          <div className="space-y-3 pt-3 border-t border-[#D7C5A5]/30">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Order Amounts (BDT)</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Subtotal (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={subtotal}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setSubtotal(val);
                    recalcTotal(val, shippingFee, discountAmount);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Delivery Fee (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={shippingFee}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setShippingFee(val);
                    recalcTotal(subtotal, val, discountAmount);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Discount (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setDiscountAmount(val);
                    recalcTotal(subtotal, shippingFee, val);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#465137] mb-1">
                  Total Amount (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border-2 border-[#68734B] font-bold text-[#465137]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Advance Paid (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={verifiedPaidAmount}
                  onChange={(e) =>
                    setVerifiedPaidAmount(Number(e.target.value) || 0)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Payment Status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] bg-white font-semibold"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>
          </div>

          {/* Manual Steadfast Parcel Update / Sync */}
          <div className="space-y-3 pt-3 border-t border-[#D7C5A5]/30">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137]">
              Steadfast Parcel (Manual Update / Already Added in Portal)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Parcel Status
                </label>
                <select
                  value={steadfastStatus}
                  onChange={(e) => setSteadfastStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] bg-white font-semibold"
                >
                  <option value="">Not Booked</option>
                  <option value="in_review">In Review</option>
                  <option value="pending">Pending</option>
                  <option value="hold">Hold</option>
                  <option value="delivered">Delivered</option>
                  <option value="partial_delivered">Partial Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Consignment ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. 328115793"
                  value={steadfastConsignmentId}
                  onChange={(e) => setSteadfastConsignmentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Tracking Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. SFR261201..."
                  value={steadfastTrackingCode}
                  onChange={(e) => setSteadfastTrackingCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Tracking Link
                </label>
                <input
                  type="text"
                  placeholder="https://steadfast.com.bd/tl/..."
                  value={steadfastTrackingLink}
                  onChange={(e) => setSteadfastTrackingLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">
                  Partial Delivered Amount (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="Amount collected on partial delivery"
                  value={partialDeliveredAmount}
                  onChange={(e) => setPartialDeliveredAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#292B26] mb-1">
                  Partial Delivery Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. Customer returned 1 piece due to color preference"
                  value={partialDeliveryReason}
                  onChange={(e) => setPartialDeliveryReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#D7C5A5]/30">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-[#D7C5A5] font-semibold text-[#77786F] hover:bg-[#FAF7F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-[#465137] hover:bg-[#68734B] text-white font-bold flex items-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
