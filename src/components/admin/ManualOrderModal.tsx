"use client";

import React, { useState } from "react";
import Image from "next/image";
import { X, Plus, Trash2, ShoppingBag, User, Truck, Check } from "lucide-react";
import { applyCategoryDiscount } from "@/lib/discounts";

const BD_DISTRICTS = [
  "Bagerhat", "Bandarban", "Barguna", "Barishal", "Bhola", "Bogura", "Brahmanbaria", "Chandpur",
  "Chapainawabganj", "Chattogram", "Chuadanga", "Comilla", "Cox's Bazar", "Dhaka", "Dinajpur",
  "Faridpur", "Feni", "Gaibandha", "Gazipur", "Gopalganj", "Habiganj", "Jamalpur", "Jashore",
  "Jhalokati", "Jhenaidah", "Joypurhat", "Khagrachhari", "Khulna", "Kishoreganj", "Kurigram",
  "Kushtia", "Lakshmipur", "Lalmonirhat", "Madaripur", "Magura", "Manikganj", "Meherpur",
  "Moulvibazar", "Munshiganj", "Mymensingh", "Naogaon", "Narail", "Narayanganj", "Narsingdi",
  "Natore", "Netrokona", "Nilphamari", "Noakhali", "Pabna", "Panchagarh", "Patuakhali",
  "Pirojpur", "Rajbari", "Rajshahi", "Rangamati", "Rangpur", "Satkhira", "Shariatpur",
  "Sherpur", "Sirajganj", "Sunamganj", "Sylhet", "Tangail", "Thakurgaon",
];

interface ManualOrderModalProps {
  products: any[];
  onClose: () => void;
  onOrderCreated: () => void;
}

interface OrderItemRow {
  productId: string;
  variantId: string;
  title: string;
  color: string;
  size: string;
  image: string;
  price: number;
  quantity: number;
}

export const ManualOrderModal: React.FC<ManualOrderModalProps> = ({
  products,
  onClose,
  onOrderCreated,
}) => {
  // Customer and Delivery Info
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [orderSource, setOrderSource] = useState<"whatsapp" | "messenger" | "phone" | "other">("whatsapp");
  const [deliveryZone, setDeliveryZone] = useState<"inside" | "suburbs" | "outside">("inside");
  const [district, setDistrict] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [paymentStatus, setPaymentStatus] = useState<"unpaid" | "paid">("unpaid");
  const [customShippingFee, setCustomShippingFee] = useState<number>(80);
  const [customTotalOverride, setCustomTotalOverride] = useState<number | "">("");

  // Items
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || "");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [itemQty, setItemQty] = useState<number>(1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected product object
  const activeProduct = products.find((p) => p.id === selectedProductId) || products[0];
  const activeVariants = [...(activeProduct?.product_variants || [])].sort((a: any, b: any) => {
    const sizeRank = (s?: string) => {
      const u = (s || "").toUpperCase();
      if (u === "M") return 1;
      if (u === "L") return 2;
      if (u === "XL") return 3;
      return 4;
    };
    const rA = sizeRank(a.size);
    const rB = sizeRank(b.size);
    if (rA !== rB) return rA - rB;
    return String(a.color_en || "").localeCompare(String(b.color_en || ""));
  });

  const handleDeliveryZoneChange = (zone: "inside" | "suburbs" | "outside") => {
    setDeliveryZone(zone);
    setCustomShippingFee(zone === "inside" ? 80 : zone === "suburbs" ? 100 : 120);
    if (zone === "inside" || zone === "suburbs") {
      setDistrict("Dhaka");
    } else if (district === "Dhaka") {
      setDistrict("Chattogram");
    }
  };

  const handleAddItem = () => {
    if (!activeProduct) return;
    const variant = activeVariants.find((v: any) => v.id === selectedVariantId) || activeVariants[0];
    const stock = Number(variant?.stock ?? variant?.stock_quantity ?? 0);
    if (stock <= 0) {
      setError("This variant is out of stock and cannot be added.");
      return;
    }
    if (itemQty > stock) {
      setError(`Only ${stock} unit(s) available in stock for this variant.`);
      return;
    }
    setError("");

    let variantImg = activeProduct.images?.[0] || "";
    let cleanColorBn = variant?.color_bn || "";
    if (cleanColorBn.includes("||")) {
      const parts = cleanColorBn.split("||");
      cleanColorBn = parts[0];
      if (parts[1]) variantImg = parts[1];
    } else if (variant?.image) {
      variantImg = variant.image;
    }

    const rawPrice = Number(variant?.price || activeProduct.base_price || 0);
    const catSlug = activeProduct.categories?.slug || activeProduct.categorySlug || null;
    const discountedPrice = applyCategoryDiscount(rawPrice, catSlug).price;

    const newItem: OrderItemRow = {
      productId: activeProduct.id,
      variantId: variant?.id || "",
      title: activeProduct.title_en || activeProduct.title?.en || "Product",
      color: variant?.color_en || "Default",
      size: variant?.size || "Standard",
      image: variantImg,
      price: discountedPrice,
      quantity: Number(itemQty) > 0 ? Number(itemQty) : 1,
    };

    setItems((prev) => [...prev, newItem]);
    setItemQty(1);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Calculations
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const calculatedTotal = subtotal + Number(customShippingFee);
  const totalAmount =
    customTotalOverride !== "" ? Number(customTotalOverride) : calculatedTotal;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setErrorMsg("Please provide customer name, contact phone number, and address.");
      return;
    }
    if (items.length === 0) {
      setErrorMsg("Please add at least one product item to this order.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      customerName: customerName.trim(),
      phone: phone.trim(),
      deliveryZone,
      deliveryAddress: {
        district,
        cityArea: district,
        fullAddress: address.trim(),
      },
      paymentMethod,
      paymentStatus,
      subtotal,
      shippingFee: Number(customShippingFee),
      discountAmount: 0,
      totalAmount,
      items: items.map((i) => ({
        variantId: i.variantId || undefined,
        title: i.title,
        color: i.color,
        size: i.size,
        image: i.image,
        unitPrice: i.price,
        quantity: i.quantity,
        totalPrice: i.price * i.quantity,
      })),
      deliveryNotes: `[Order Source: ${orderSource.toUpperCase()}] ${deliveryNotes ? "- " + deliveryNotes : ""}`.trim(),
    };

    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onOrderCreated();
        onClose();
      } else {
        setErrorMsg(data.message || "Failed to create manual order.");
      }
    } catch {
      setErrorMsg("Network error creating order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="relative max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#D7C5A5] my-auto">
        {/* Header */}
        <div className="p-5 border-b border-[#D7C5A5]/40 bg-[#FAF7F2] flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#292B26] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#68734B]" />
              <span>Create Manual Customer Order</span>
            </h2>
            <p className="text-xs text-[#77786F]">
              Record WhatsApp, Messenger, or Phone call orders directly into the database.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 text-[#292B26] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Customer and Order Source */}
          <div className="space-y-3">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Customer and Channel</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#292B26] mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fatima Begum"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">Contact Phone *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 017XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden focus:border-[#68734B]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">Order Source</label>
                <select
                  value={orderSource}
                  onChange={(e) => setOrderSource(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden bg-white"
                >
                  <option value="whatsapp">WhatsApp Order</option>
                  <option value="messenger">Facebook Messenger</option>
                  <option value="phone">Direct Phone Call</option>
                  <option value="other">Other / Walk-in</option>
                </select>
              </div>
            </div>
          </div>

          {/* Delivery and Address */}
          <div className="space-y-3 pt-3 border-t border-[#D7C5A5]/30">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Delivery Information</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#292B26] mb-1">Delivery Zone</label>
                <select
                  value={deliveryZone}
                  onChange={(e) => handleDeliveryZoneChange(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden bg-white"
                >
                  <option value="inside">Inside Dhaka (৳80)</option>
                  <option value="suburbs">Dhaka Suburbs (৳100)</option>
                  <option value="outside">Outside Dhaka (৳120)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">District</label>
                <select
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden bg-white"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#292B26] mb-1">Shipping Fee (BDT)</label>
                <input
                  type="number"
                  min="0"
                  value={customShippingFee}
                  onChange={(e) => setCustomShippingFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] font-bold focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#292B26] mb-1">Full Delivery Address *</label>
              <textarea
                rows={2}
                required
                placeholder="House, Road, Area, Thana details..."
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#292B26] mb-1">Notes / Special Instructions</label>
              <input
                type="text"
                placeholder="e.g. Call before delivery / urgent delivery"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D7C5A5] focus:outline-hidden"
              />
            </div>
          </div>

          {/* Add Products to Order */}
          <div className="space-y-3 pt-3 border-t border-[#D7C5A5]/30">
            <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#465137] flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-[#68734B]" />
              <span>Order Items ({items.length})</span>
            </h3>

            {/* Item Selector Row */}
            <div className="p-3 bg-[#FAF7F2] rounded-2xl border border-[#D7C5A5]/40 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">Select Product</label>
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
                <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">Color / Size Variant</label>
                <select
                  value={selectedVariantId}
                  onChange={(e) => setSelectedVariantId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D7C5A5] bg-white text-xs"
                >
                  {activeVariants.map((v: any) => {
                    const stock = Number(v.stock ?? v.stock_quantity ?? 0);
                    return (
                      <option key={v.id} value={v.id} disabled={stock <= 0}>
                        {v.color_en || "Default"} - {v.size || "Standard"} (৳{v.price}) [{stock > 0 ? `Stock: ${stock}` : "Out of Stock"}]
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[10px] font-bold uppercase text-[#77786F] mb-1">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={itemQty}
                  onChange={(e) => setItemQty(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-[#D7C5A5] text-xs font-bold text-center"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full py-1.5 px-3 bg-[#465137] hover:bg-[#68734B] text-white rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            {/* List of Added Items */}
            {items.length > 0 ? (
              <div className="space-y-2 border border-[#D7C5A5]/30 rounded-2xl p-3 bg-white">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-xl bg-[#FAF7F2] border border-[#D7C5A5]/30"
                  >
                    <div className="flex items-center gap-2.5">
                      {item.image && (
                        <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-[#D7C5A5] bg-white shrink-0">
                          <Image src={item.image} alt={item.title} fill className="object-cover" unoptimized />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-[#292B26] text-xs">{item.title}</p>
                        <p className="text-[10px] text-[#77786F]">
                          {item.color} / {item.size} × {item.quantity}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setItems((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, quantity: qty } : it))
                          );
                        }}
                        className="w-12 px-1.5 py-1 rounded border border-[#D7C5A5] text-center font-bold text-xs bg-white"
                        title="Quantity"
                      />
                      <span className="font-bold text-[#465137] text-xs min-w-[55px] text-right">
                        ৳{item.price * item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-gray-400 hover:text-red-600 p-1"
                        title="Remove Item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-4 text-gray-400 italic">No products added to this order yet.</p>
            )}
          </div>

          {/* Payment and Order Summary */}
          <div className="p-4 bg-[#FAF7F2] rounded-2xl border border-[#D7C5A5]/40 space-y-2.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-[#77786F]">Items Subtotal:</span>
              <span className="font-bold text-[#292B26]">৳{subtotal}</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-[#77786F]">Shipping Fee:</span>
              <span className="font-bold text-[#292B26]">৳{customShippingFee}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-bold pt-2 border-t border-[#D7C5A5]/40 text-[#465137]">
              <span>Grand Total (Editable):</span>
              <input
                type="number"
                min="0"
                value={customTotalOverride !== "" ? customTotalOverride : calculatedTotal}
                onChange={(e) =>
                  setCustomTotalOverride(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-28 px-2.5 py-1 rounded-lg border border-[#68734B] bg-white text-right font-bold text-[#465137]"
              />
            </div>
          </div>

          {/* Footer CTA */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-[#D7C5A5] font-semibold text-[#77786F] hover:bg-[#FAF7F2] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || items.length === 0}
              className="px-6 py-2.5 rounded-full bg-[#465137] hover:bg-[#68734B] text-white font-bold transition-all disabled:opacity-50 flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? "Creating Order..." : `Place Order (৳${totalAmount})`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
