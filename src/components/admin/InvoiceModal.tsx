"use client";

import React, { useState } from "react";
import { X, MessageCircle, Download, Copy, Check, FileText } from "lucide-react";
import { getCategoryDiscountPercent } from "@/lib/discounts";

interface InvoiceModalProps {
  order: any;
  products?: any[];
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  order,
  products = [],
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const customer = order.customer || {};
  const addr = order.delivery_address || {};
  const items = order.items || order.order_items || [];

  const customerName = customer.full_name || addr.full_name || "Valued Customer";
  const rawPhone = String(customer.canonical_phone || addr.phone || "").replace(/[^0-9]/g, "");
  const waPhone = rawPhone.startsWith("880")
    ? rawPhone
    : rawPhone.startsWith("01")
    ? `88${rawPhone}`
    : rawPhone;

  const rawAddr = String(addr.address || "").trim();
  const rawCity = String(addr.city_area || "").trim();
  const rawDist = String(addr.district || "").trim();
  const addrParts = [rawAddr];
  if (rawCity && !rawAddr.toLowerCase().includes(rawCity.toLowerCase())) {
    addrParts.push(rawCity);
  }
  if (
    rawDist &&
    rawDist.toLowerCase() !== rawCity.toLowerCase() &&
    !rawAddr.toLowerCase().includes(rawDist.toLowerCase())
  ) {
    addrParts.push(rawDist);
  }
  const fullAddress = addrParts.filter(Boolean).join(", ");
  const isInsideDhaka =
    order.delivery_zone === "inside_dhaka" ||
    String(addr.district || "").toLowerCase().includes("dhaka");
  const deliveryTimeline = isInsideDhaka ? "24–48 hours" : "48–72 hours";

  const totalAmount = Number(order.total_amount) || 0;
  const discountAmount = Number(order.discount_amount) || 0;
  const verifiedPaid = Number(order.verified_paid_amount) || 0;
  const codAmount =
    order.payment_status === "paid" ? 0 : Math.max(0, totalAmount - verifiedPaid);

  const getItemPricing = (item: any) => {
    const qty = Number(item.quantity) || 1;
    const paidTotal = Number(item.total_price) || 0;
    const matchedProd = products.find(
      (p) =>
        (p.title_en || p.title?.en || "").toLowerCase() ===
        String(item.snapshot_title || "").toLowerCase()
    );
    const catSlug = matchedProd?.categories?.slug || matchedProd?.categorySlug || null;
    const pct = getCategoryDiscountPercent(catSlug);
    if (pct > 0 && paidTotal > 0) {
      const regularTotal = Math.round(paidTotal / (1 - pct / 100));
      return { regularTotal, pct, paidTotal, qty };
    }
    return { regularTotal: paidTotal, pct: 0, paidTotal, qty };
  };

  const itemsText = items
    .map((item: any, idx: number) => {
      const { regularTotal, pct, paidTotal, qty } = getItemPricing(item);
      const base = `${idx + 1}. ${item.snapshot_title} (${
        item.snapshot_color || "Standard"
      }${item.snapshot_size ? ` - ${item.snapshot_size}` : ""}) × ${qty}`;
      if (pct > 0) {
        return `${base}\n   Regular: ~৳${regularTotal}~ | *${pct}% OFF* → *৳${paidTotal}*`;
      }
      return `${base} = ৳${paidTotal}`;
    })
    .join("\n");

  const invoiceText = [
    `*EXPLODE — Order Invoice*`,
    `Order ID: *${order.order_number}*`,
    `Date: ${new Date(order.created_at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`,
    ``,
    `*Customer:* ${customerName}`,
    `*Phone:* ${customer.canonical_phone || addr.phone || ""}`,
    `*Address:* ${fullAddress}`,
    ``,
    `*Ordered Items:*`,
    itemsText,
    ``,
    `Subtotal: ৳${Number(order.subtotal) || 0}`,
    `Delivery Charge: ৳${Number(order.shipping_fee) || 0}`,
    discountAmount > 0 ? `Discount: -৳${discountAmount}` : null,
    verifiedPaid > 0 ? `Advance Paid: -৳${verifiedPaid}` : null,
    `*Total Payable (COD): ৳${codAmount}*`,
    ``,
    order.steadfast_tracking_link
      ? `*Track Parcel:* ${order.steadfast_tracking_link}`
      : null,
    `*Delivery Time:* Your parcel will be delivered within *${deliveryTimeline}* (48/72 hours).`,
    ``,
    `Thank you for shopping with EXPLODE!`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const whatsappUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(invoiceText)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(invoiceText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJpg = () => {
    const canvas = document.createElement("canvas");
    const width = 800;
    const height = 720 + items.length * 42;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#FAF7F2";
    ctx.fillRect(0, 0, width, height);

    // Header bar
    ctx.fillStyle = "#465137";
    ctx.fillRect(0, 0, width, 110);

    ctx.fillStyle = "#FAF7F2";
    ctx.font = "bold 32px Georgia, serif";
    ctx.fillText("EXPLODE", 40, 52);

    ctx.fillStyle = "#D7C5A5";
    ctx.font = "16px sans-serif";
    ctx.fillText("Increase your beauty with modesty.", 40, 82);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`INVOICE #${order.order_number}`, width - 40, 58);
    ctx.font = "14px sans-serif";
    ctx.fillText(
      new Date(order.created_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      width - 40,
      84
    );
    ctx.textAlign = "left";

    // Customer section
    let y = 155;
    ctx.fillStyle = "#292B26";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("BILL TO:", 40, y);
    y += 26;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(customerName, 40, y);
    y += 24;
    ctx.fillStyle = "#555555";
    ctx.font = "15px sans-serif";
    ctx.fillText(`Phone: ${customer.canonical_phone || addr.phone || ""}`, 40, y);
    y += 22;
    ctx.fillText(`Address: ${fullAddress.slice(0, 75)}`, 40, y);

    // Divider
    y += 30;
    ctx.strokeStyle = "#D7C5A5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(width - 40, y);
    ctx.stroke();

    // Items header
    y += 32;
    ctx.fillStyle = "#465137";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("ITEM", 40, y);
    ctx.textAlign = "right";
    ctx.fillText("TOTAL", width - 40, y);
    ctx.textAlign = "left";

    y += 18;
    ctx.fillStyle = "#292B26";
    items.forEach((item: any, idx: number) => {
      const { regularTotal, pct, paidTotal, qty } = getItemPricing(item);
      y += 28;
      ctx.font = "15px sans-serif";
      const label = `${idx + 1}. ${item.snapshot_title} (${item.snapshot_color || "Standard"}${
        item.snapshot_size ? ` - ${item.snapshot_size}` : ""
      }) × ${qty}`;
      if (label.length > 52) {
        let splitIdx = label.lastIndexOf(" ", 52);
        if (splitIdx <= 0) splitIdx = 52;
        const line1 = label.slice(0, splitIdx).trim();
        const line2 = label.slice(splitIdx).trim();
        ctx.fillText(line1, 40, y);
        ctx.textAlign = "right";
        if (pct > 0) {
          ctx.fillStyle = "#77786F";
          ctx.font = "13px sans-serif";
          ctx.fillText(`Reg: BDT ${regularTotal} (${pct}% OFF)`, width - 130, y);
          ctx.fillStyle = "#465137";
          ctx.font = "bold 15px sans-serif";
          ctx.fillText(`BDT ${paidTotal}`, width - 40, y);
        } else {
          ctx.font = "bold 15px sans-serif";
          ctx.fillText(`BDT ${paidTotal}`, width - 40, y);
        }
        ctx.fillStyle = "#292B26";
        ctx.textAlign = "left";
        ctx.font = "15px sans-serif";
        y += 20;
        ctx.fillText(line2.slice(0, 56), 56, y);
      } else {
        ctx.fillText(label, 40, y);
        ctx.textAlign = "right";
        if (pct > 0) {
          ctx.fillStyle = "#77786F";
          ctx.font = "13px sans-serif";
          ctx.fillText(`Reg: BDT ${regularTotal} (${pct}% OFF)`, width - 130, y);
          ctx.fillStyle = "#465137";
          ctx.font = "bold 15px sans-serif";
          ctx.fillText(`BDT ${paidTotal}`, width - 40, y);
        } else {
          ctx.font = "bold 15px sans-serif";
          ctx.fillText(`BDT ${paidTotal}`, width - 40, y);
        }
        ctx.fillStyle = "#292B26";
        ctx.textAlign = "left";
      }
    });

    // Totals
    y += 35;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(width - 40, y);
    ctx.stroke();

    y += 32;
    ctx.font = "15px sans-serif";
    ctx.fillStyle = "#555555";
    ctx.fillText("Subtotal:", 40, y);
    ctx.textAlign = "right";
    ctx.fillText(`BDT ${Number(order.subtotal) || 0}`, width - 40, y);
    ctx.textAlign = "left";

    y += 26;
    ctx.fillText("Delivery Charge:", 40, y);
    ctx.textAlign = "right";
    ctx.fillText(`BDT ${Number(order.shipping_fee) || 0}`, width - 40, y);
    ctx.textAlign = "left";

    if (discountAmount > 0) {
      y += 26;
      ctx.fillText("Discount:", 40, y);
      ctx.textAlign = "right";
      ctx.fillText(`-BDT ${discountAmount}`, width - 40, y);
      ctx.textAlign = "left";
    }

    if (verifiedPaid > 0) {
      y += 26;
      ctx.fillText("Advance Paid:", 40, y);
      ctx.textAlign = "right";
      ctx.fillText(`-BDT ${verifiedPaid}`, width - 40, y);
      ctx.textAlign = "left";
    }

    y += 38;
    ctx.fillStyle = "#465137";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("TOTAL PAYABLE (COD):", 40, y);
    ctx.textAlign = "right";
    ctx.fillText(`BDT ${codAmount}`, width - 40, y);
    ctx.textAlign = "left";

    // Delivery notice box
    y += 45;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(40, y, width - 80, 75);
    ctx.strokeStyle = "#D7C5A5";
    ctx.strokeRect(40, y, width - 80, 75);

    ctx.fillStyle = "#465137";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(`Delivery Timeline: Will be delivered within ${deliveryTimeline} (48/72 hours).`, 58, y + 30);
    ctx.fillStyle = "#555555";
    ctx.font = "13px sans-serif";
    ctx.fillText(
      order.steadfast_tracking_link
        ? `Track: ${order.steadfast_tracking_link}`
        : "WhatsApp Support: +880 1999-101157",
      58,
      y + 54
    );

    const link = document.createElement("a");
    link.download = `Invoice-${order.order_number}.jpg`;
    link.href = canvas.toDataURL("image/jpeg", 0.95);
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#D7C5A5] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 bg-[#465137] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#D7C5A5]" />
            <div>
              <h3 className="font-serif font-bold text-base">
                Invoice #{order.order_number}
              </h3>
              <p className="text-[11px] text-[#D7C5A5]">
                Send to {customerName} ({customer.canonical_phone || addr.phone})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview */}
        <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto bg-[#FAF7F2]/50">
          <pre className="whitespace-pre-wrap font-sans text-xs text-[#292B26] bg-white p-4 rounded-2xl border border-[#D7C5A5]/40 leading-relaxed">
            {invoiceText}
          </pre>
        </div>

        {/* Actions */}
        <div className="p-4 bg-white border-t border-[#D7C5A5]/40 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="px-4 py-2 rounded-full border border-[#D7C5A5] text-xs font-semibold text-[#465137] hover:bg-[#FAF7F2] flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied!" : "Copy Text"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJpg}
            className="px-4 py-2 rounded-full border border-[#D7C5A5] text-xs font-semibold text-[#465137] hover:bg-[#FAF7F2] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JPG</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send to WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
