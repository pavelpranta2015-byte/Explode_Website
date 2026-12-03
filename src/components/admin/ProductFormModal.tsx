"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { X, Upload, Trash2, Star, Plus, ArrowLeft, Check, AlertCircle } from "lucide-react";

interface VariantForm {
  id?: string;
  sku: string;
  color_en: string;
  color_bn: string;
  color_hex: string;
  size: string;
  price: number;
  stock_quantity: number;
  is_active: boolean;
  image?: string;
}

interface ProductFormModalProps {
  product?: any | null; // null for Add, object for Edit
  categories: any[];
  onClose: () => void;
  onSaved: () => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  product,
  categories,
  onClose,
  onSaved,
}) => {
  const isEdit = Boolean(product && product.id);

  // Form State
  const [titleEn, setTitleEn] = useState(product?.title_en || product?.title?.en || "");
  const [titleBn, setTitleBn] = useState(product?.title_bn || product?.title?.bn || "");
  const [slug, setSlug] = useState(product?.slug || "");
  const [sku, setSku] = useState(product?.sku || "");
  const [categoryId, setCategoryId] = useState(() => {
    if (product?.category_id && categories.some((c) => c.id === product.category_id)) {
      return product.category_id;
    }
    const matched = categories.find((c) => c.slug === product?.categorySlug);
    if (matched) return matched.id;
    return categories[0]?.id || "";
  });
  const [basePrice, setBasePrice] = useState<number>(product?.base_price || product?.price || 0);
  const [discountPrice, setDiscountPrice] = useState<number | "">(
    product?.discount_price !== undefined ? product.discount_price : ""
  );
  const [shortDescEn, setShortDescEn] = useState(
    product?.short_description_en || product?.shortDescription?.en || ""
  );
  const [shortDescBn, setShortDescBn] = useState(
    product?.short_description_bn || product?.shortDescription?.bn || ""
  );
  const [descEn, setDescEn] = useState(product?.description_en || product?.description?.en || "");
  const [descBn, setDescBn] = useState(product?.description_bn || product?.description?.bn || "");
  const [fabricEn, setFabricEn] = useState(product?.fabric_en || product?.material?.en || "");
  const [fabricBn, setFabricBn] = useState(product?.fabric_bn || product?.material?.bn || "");
  const [careEn, setCareEn] = useState(product?.care_instructions_en || product?.careInstructions?.en || "");
  const [careBn, setCareBn] = useState(product?.care_instructions_bn || product?.careInstructions?.bn || "");

  // Flags
  const [isFeatured, setIsFeatured] = useState(Boolean(product?.is_featured ?? product?.isFeatured));
  const [isNewArrival, setIsNewArrival] = useState(Boolean(product?.is_new_arrival ?? product?.isNewArrival));
  const [isBestSeller, setIsBestSeller] = useState(Boolean(product?.is_best_seller ?? product?.isBestSeller));
  const [isActive, setIsActive] = useState(product?.is_active ?? true);

  // Images state
  const [images, setImages] = useState<string[]>(product?.images || []);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingVariantIndex, setUploadingVariantIndex] = useState<number | null>(null);
  const variantFileInputRef = useRef<HTMLInputElement>(null);
  const currentVariantIndexRef = useRef<number | null>(null);

  // Variants state
  const [variants, setVariants] = useState<VariantForm[]>(() => {
    if (product?.product_variants && product.product_variants.length > 0) {
      return product.product_variants.map((v: any) => {
        let vImg = v.image || "";
        let colorBn = v.color_bn || "ডিফল্ট";
        if (!vImg && colorBn.includes("||")) {
          const parts = colorBn.split("||");
          colorBn = parts[0];
          vImg = parts[1] || "";
        }
        return {
          id: v.id,
          sku: v.sku || "",
          color_en: v.color_en || "Default",
          color_bn: colorBn,
          color_hex: v.color_hex || "#292B26",
          size: v.size || "Standard",
          price: Number(v.price) || 0,
          stock_quantity: Number(v.stock_quantity) || 0,
          is_active: v.is_active ?? true,
          image: vImg || undefined,
        };
      }).sort((a: VariantForm, b: VariantForm) => {
        const sizeRank = (s: string) => {
          const u = (s || "").toUpperCase();
          if (u === "M") return 1;
          if (u === "L") return 2;
          if (u === "XL") return 3;
          return 4;
        };
        const rA = sizeRank(a.size);
        const rB = sizeRank(b.size);
        if (rA !== rB) return rA - rB;
        return a.stock_quantity - b.stock_quantity;
      });
    }
    return [
      {
        sku: `${product?.slug || "sku"}-std`,
        color_en: "Default",
        color_bn: "ডিফল্ট",
        color_hex: "#292B26",
        size: "Standard",
        price: product?.base_price || product?.price || 0,
        stock_quantity: 15,
        is_active: true,
        image: product?.images?.[0] || undefined,
      },
    ];
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handle title change and auto-generate slug for new products
  const handleTitleEnChange = (val: string) => {
    setTitleEn(val);
    if (!isEdit) {
      const generated = val
        .toLowerCase()
        .replace(/https?:\/\/[^\/]+/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  };

  // Upload image to Supabase Storage
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setErrorMsg(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (res.ok && data.success && data.url) {
          setImages((prev) => [...prev, data.url]);
        } else {
          setErrorMsg(data.message || `Failed to upload ${file.name}`);
        }
      }
    } catch {
      setErrorMsg("Network error during image upload.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const setAsMainImage = (index: number) => {
    if (index === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [selected] = copy.splice(index, 1);
      copy.unshift(selected);
      return copy;
    });
  };

  // Upload single image for a specific variant
  const handleVariantFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetIdx = currentVariantIndexRef.current;
    if (!file || targetIdx === null) return;

    setUploadingVariantIndex(targetIdx);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        // Set variant image
        updateVariant(targetIdx, "image", data.url);
        // Also add to product gallery if not already present
        setImages((prev) => (prev.includes(data.url) ? prev : [...prev, data.url]));
      } else {
        setErrorMsg(data.message || `Failed to upload photo for variant`);
      }
    } catch {
      setErrorMsg("Network error during variant image upload.");
    } finally {
      setUploadingVariantIndex(null);
      currentVariantIndexRef.current = null;
      if (variantFileInputRef.current) variantFileInputRef.current.value = "";
    }
  };

  const triggerVariantUpload = (vIdx: number) => {
    currentVariantIndexRef.current = vIdx;
    variantFileInputRef.current?.click();
  };

  // Variant operations (prepend new variant at top for easy editing)
  const addVariant = () => {
    setVariants((prev) => [
      {
        sku: `${slug || "sku"}-${prev.length + 1}`,
        color_en: "Black",
        color_bn: "কালো",
        color_hex: "#292B26",
        size: "Free Size",
        price: basePrice || 0,
        stock_quantity: 10,
        is_active: true,
      },
      ...prev,
    ]);
  };

  const updateVariant = (index: number, field: keyof VariantForm, value: any) => {
    setVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const removeVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn || !titleBn || !slug || !categoryId) {
      setErrorMsg("Please fill in English title, Bengali title, slug, and category.");
      return;
    }

    if (discountPrice !== "" && Number(discountPrice) > Number(basePrice)) {
      setErrorMsg("Discount price cannot be higher than regular base price.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    // Sanitize slug (in case user pasted full URL)
    const cleanSlug = slug
      .trim()
      .toLowerCase()
      .replace(/https?:\/\/[^\/]+/g, "")
      .replace(/^(\/[a-z]{2}\/product\/|\/product\/)/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const payload = {
      title_en: titleEn,
      title_bn: titleBn,
      slug: cleanSlug,
      sku: sku || undefined,
      category_id: categoryId,
      base_price: Number(basePrice),
      short_description_en: shortDescEn,
      short_description_bn: shortDescBn,
      description_en: descEn,
      description_bn: descBn,
      fabric_en: fabricEn,
      fabric_bn: fabricBn,
      care_instructions_en: careEn,
      care_instructions_bn: careBn,
      is_featured: isFeatured,
      is_new_arrival: isNewArrival,
      is_best_seller: isBestSeller,
      is_active: isActive,
      images,
      variants,
    };

    try {
      const endpoint = isEdit ? `/api/admin/products/${product.id}` : "/api/admin/products";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onSaved();
      } else {
        setErrorMsg(data.message || "Failed to save product.");
      }
    } catch {
      setErrorMsg("Network error saving product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D7C5A5]/60 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-[#D7C5A5]/30 flex items-center justify-between">
          <div>
            <h2 className="font-serif-heading font-bold text-lg text-[#292B26]">
              {isEdit ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="text-xs text-[#77786F]">
              {isEdit ? `Updating: ${titleEn}` : "Fill in product info, pricing, colors and sizes."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-[#77786F] hover:text-[#292B26]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {errorMsg && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Basic Info */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137]">Basic Information</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Product Name (English) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ribbed Jersey Ready Hijab"
                  value={titleEn}
                  onChange={(e) => handleTitleEnChange(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Product Name (Bengali) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. রিবড জার্সি রেডি হিজাব"
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Category *
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en} ({c.name_bn})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  URL Slug *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ribbed-jersey-ready-hijab"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full font-mono text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  SKU / Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. EX-RJH-001"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full font-mono text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Pricing */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137]">Pricing (BDT)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Regular Price (BDT ৳) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={basePrice}
                  onChange={(e) => {
                    const newBasePrice = Number(e.target.value);
                    const oldBasePrice = basePrice;
                    setBasePrice(newBasePrice);
                    // Automatically update variants that share the base price or default price
                    setVariants((prev) =>
                      prev.map((v) =>
                        v.price === oldBasePrice || v.price === 0 || !v.price
                          ? { ...v, price: newBasePrice }
                          : v
                      )
                    );
                  }}
                  className="w-full text-xs font-bold px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Discount Price (Optional BDT ৳)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Leave empty if no discount"
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Product Photos */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137]">
                  Product Images ({images.length})
                </h3>
                <p className="text-[11px] text-[#77786F]">
                  The first image is the Main Thumbnail shown in the catalog. Click the star to set as main.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                className="hidden"
                id="product-images-upload"
              />
              {/* Variant specific upload input */}
              <input
                ref={variantFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleVariantFileUpload}
                className="hidden"
              />
              <label
                htmlFor="product-images-upload"
                className={`flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#D7C5A5] text-xs font-semibold text-[#465137] hover:bg-[#FAF7F2] cursor-pointer shadow-2xs transition-colors ${
                  isUploading ? "opacity-50 pointer-events-none" : ""
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[#68734B]" />
                <span>{isUploading ? "Uploading..." : "Upload Photos"}</span>
              </label>
            </div>

            {images.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
                {images.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    className={`group relative aspect-square rounded-xl overflow-hidden border-2 bg-white shadow-2xs ${
                      idx === 0 ? "border-[#68734B]" : "border-gray-200"
                    }`}
                  >
                    <Image
                      src={imgUrl}
                      alt={`Product image ${idx + 1}`}
                      fill
                      unoptimized={imgUrl.startsWith("http")}
                      className="object-cover"
                    />

                    {/* Badge for main image */}
                    {idx === 0 && (
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#68734B] text-white text-[9px] font-bold">
                        Main
                      </span>
                    )}

                    {/* Overlay Actions */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      {idx !== 0 && (
                        <button
                          type="button"
                          onClick={() => setAsMainImage(idx)}
                          className="p-1.5 bg-white/90 hover:bg-white text-[#68734B] rounded-full shadow-xs"
                          title="Set as Main Thumbnail"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="p-1.5 bg-white/90 hover:bg-white text-red-600 rounded-full shadow-xs"
                        title="Remove Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 border-2 border-dashed border-[#D7C5A5]/60 rounded-xl bg-white/60">
                <Upload className="w-8 h-8 text-[#D7C5A5] mx-auto mb-2" />
                <p className="text-xs text-[#77786F]">No product photos uploaded yet.</p>
              </div>
            )}
          </div>

          {/* Section 4: Variants (Colors, Sizes, Stock) */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137]">
                  Color and Size Variants ({variants.length})
                </h3>
                <p className="text-[11px] text-[#77786F]">
                  Manage stock and prices for each individual color and size combination.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (basePrice > 0) {
                      setVariants((prev) => prev.map((v) => ({ ...v, price: basePrice })));
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-white border border-[#D7C5A5] text-[11px] font-semibold text-[#465137] hover:bg-[#FAF7F2]"
                  title="Apply the Base Price above to all variants"
                >
                  Set all to ৳{basePrice || 0}
                </button>
                <button
                  type="button"
                  onClick={addVariant}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#D7C5A5] text-xs font-semibold text-[#465137] hover:bg-[#FAF7F2]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Variant</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {variants.map((v, vIdx) => (
                <div
                  key={vIdx}
                  className="bg-white p-3.5 rounded-xl border border-[#D7C5A5]/40 space-y-3"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-center">
                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-[#77786F] uppercase">Color</label>
                      <input
                        type="text"
                        value={v.color_en}
                        onChange={(e) => updateVariant(vIdx, "color_en", e.target.value)}
                        placeholder="e.g. Olive Green"
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-[#D7C5A5]"
                      />
                    </div>

                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-[#77786F] uppercase">Size</label>
                      <input
                        type="text"
                        value={v.size}
                        onChange={(e) => updateVariant(vIdx, "size", e.target.value)}
                        placeholder="e.g. Free Size, L, XL"
                        className="w-full text-xs px-2 py-1.5 rounded-lg border border-[#D7C5A5]"
                      />
                    </div>

                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-[#77786F] uppercase">Price (BDT)</label>
                      <input
                        type="number"
                        min="0"
                        value={v.price}
                        onChange={(e) => updateVariant(vIdx, "price", Number(e.target.value))}
                        className="w-full text-xs font-bold px-2 py-1.5 rounded-lg border border-[#D7C5A5]"
                      />
                    </div>

                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-[#77786F] uppercase">Stock Qty</label>
                      <input
                        type="number"
                        min="0"
                        value={v.stock_quantity}
                        onChange={(e) => updateVariant(vIdx, "stock_quantity", Number(e.target.value))}
                        className="w-full text-xs font-bold px-2 py-1.5 rounded-lg border border-[#D7C5A5]"
                      />
                    </div>

                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-[#77786F] uppercase">Color Hex</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={v.color_hex}
                          onChange={(e) => updateVariant(vIdx, "color_hex", e.target.value)}
                          className="w-7 h-7 rounded border border-gray-300 cursor-pointer p-0.5"
                        />
                        <input
                          type="text"
                          value={v.color_hex}
                          onChange={(e) => updateVariant(vIdx, "color_hex", e.target.value)}
                          className="w-16 font-mono text-[11px] px-1.5 py-1 rounded border border-[#D7C5A5]"
                        />
                      </div>
                    </div>

                    <div className="col-span-1 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => removeVariant(vIdx)}
                        disabled={variants.length <= 1}
                        className="p-1.5 text-gray-400 hover:text-red-600 disabled:opacity-20"
                        title="Remove variant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Variant Specific Photo Selection and Direct Upload */}
                  <div className="pt-2 border-t border-[#D7C5A5]/20 flex flex-wrap items-center gap-3">
                    <span className="text-[10px] font-bold uppercase text-[#77786F]">
                      Color Photo:
                    </span>

                    {/* Direct Upload Button for this Variant */}
                    <button
                      type="button"
                      onClick={() => triggerVariantUpload(vIdx)}
                      disabled={uploadingVariantIndex === vIdx}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D7C5A5] text-[11px] font-semibold text-[#465137] hover:bg-white hover:border-[#68734B] transition-all disabled:opacity-50"
                      title="Upload a specific photo for this color"
                    >
                      <Upload className="w-3 h-3 text-[#68734B]" />
                      <span>{uploadingVariantIndex === vIdx ? "Uploading..." : "Upload Photo"}</span>
                    </button>

                    {v.image ? (
                      <div className="flex items-center gap-2">
                        <div className="relative w-9 h-9 rounded-md overflow-hidden border border-[#D7C5A5] bg-[#FAF7F2] shrink-0">
                          <Image
                            src={v.image}
                            alt={v.color_en}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => updateVariant(vIdx, "image", "")}
                          className="text-[11px] text-red-600 hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400 italic">No photo assigned</span>
                    )}

                    {/* Quick-pick from already uploaded product images */}
                    {images.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto py-1 pl-2 border-l border-[#D7C5A5]/30">
                        <span className="text-[10px] text-[#77786F]">Or pick:</span>
                        {images.map((img, imgIdx) => (
                          <button
                            key={imgIdx}
                            type="button"
                            onClick={() => updateVariant(vIdx, "image", img)}
                            className={`relative w-7 h-7 rounded border transition-all shrink-0 overflow-hidden ${
                              v.image === img ? "ring-2 ring-[#465137] border-transparent" : "border-[#D7C5A5]/60 hover:opacity-80"
                            }`}
                            title={`Assign Image #${imgIdx + 1} to this color`}
                          >
                            <Image
                              src={img}
                              alt={`Select ${imgIdx + 1}`}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Descriptions and Fabric */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137]">Descriptions and Fabric</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Short Description (English)
                </label>
                <textarea
                  rows={2}
                  value={shortDescEn}
                  onChange={(e) => setShortDescEn(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Short Description (Bengali)
                </label>
                <textarea
                  rows={2}
                  value={shortDescBn}
                  onChange={(e) => setShortDescBn(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Fabric / Material (English)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 100% Moss Crepe"
                  value={fabricEn}
                  onChange={(e) => setFabricEn(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#465137] mb-1">
                  Fabric / Material (Bengali)
                </label>
                <input
                  type="text"
                  placeholder="e.g. ১০০% মসক্রেপ"
                  value={fabricBn}
                  onChange={(e) => setFabricBn(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-[#D7C5A5] bg-white focus:border-[#68734B] focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 6: Visibility and Badges */}
          <div className="bg-[#FAF7F2]/60 p-5 rounded-2xl border border-[#D7C5A5]/30">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#465137] mb-3">Visibility and Badges</h3>
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#292B26]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-[#68734B] accent-[#68734B]"
                />
                <span>Published (Visible on Storefront)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#292B26]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-[#68734B] accent-[#68734B]"
                />
                <span>Featured Product</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#292B26]">
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                  className="w-4 h-4 rounded text-[#68734B] accent-[#68734B]"
                />
                <span>Best Seller</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#292B26]">
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(e) => setIsNewArrival(e.target.checked)}
                  className="w-4 h-4 rounded text-[#68734B] accent-[#68734B]"
                />
                <span>New Arrival</span>
              </label>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="sticky bottom-0 bg-white pt-4 border-t border-[#D7C5A5]/30 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-[#D7C5A5] text-xs font-semibold text-[#77786F] hover:bg-[#FAF7F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-7 py-2.5 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-bold shadow-md transition-colors"
            >
              {saving ? "Saving Product..." : isEdit ? "Save Changes" : "Publish Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
