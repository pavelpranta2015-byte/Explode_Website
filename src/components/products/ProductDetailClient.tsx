"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Product, ProductVariant, Locale } from "@/types";
import { getTranslations, formatPrice } from "@/lib/i18n";
import { useCartStore } from "@/store/useCartStore";
import { useWishlistStore } from "@/store/useWishlistStore";
import {
  Heart,
  ShoppingBag,
  Zap,
  Truck,
  RotateCcw,
  ShieldCheck,
  Check,
  MessageCircle,
  Share2,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ProductDetailClientProps {
  product: Product;
  locale: Locale;
}

export const ProductDetailClient: React.FC<ProductDetailClientProps> = ({
  product,
  locale,
}) => {
  const t = getTranslations(locale);
  const router = useRouter();

  // Active image index
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Popup Modal State for Color and Size Quick-Pick
  const [colorModalColor, setColorModalColor] = useState<string | null>(null);
  // Magnifying Zoom Modal State for Main Image
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [stockOutVariantName, setStockOutVariantName] = useState<string | null>(null);

  // Swipe / Drag state for Main Image Carousel
  const dragStartX = React.useRef<number | null>(null);
  const didDrag = React.useRef<boolean>(false);

  const goToPrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (product.images.length <= 1) return;
    setActiveImageIndex((prev) => (prev === 0 ? product.images.length - 1 : prev - 1));
  };

  const goToNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (product.images.length <= 1) return;
    setActiveImageIndex((prev) => (prev === product.images.length - 1 ? 0 : prev + 1));
  };

  // Selected Variant state
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(
    product.variants[0] || {
      id: "default",
      name: product.title,
      price: product.price,
      inStock: product.inStock,
      sku: "EX-DEF",
    }
  );

  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const addToCart = useCartStore((state) => state.addItem);
  const isInWishlist = useWishlistStore((state) => state.isInWishlist(product.id));
  const toggleWishlist = useWishlistStore((state) => state.toggleItem);

  const currentPrice = selectedVariant.price || product.price;
  const currentOriginalPrice = selectedVariant.originalPrice || product.originalPrice;
  const isAvailable = product.inStock && selectedVariant.inStock;

  // Group variants by unique color
  const colorGroups = React.useMemo(() => {
    const map = new Map<string, { colorName: { en: string; bn: string }; colorHex?: string; image?: string; variants: ProductVariant[] }>();
    for (const v of product.variants) {
      const key = (v.colorName?.en || "Default").trim();
      if (!map.has(key)) {
        map.set(key, {
          colorName: v.colorName || { en: key, bn: key },
          colorHex: v.colorHex,
          image: v.image,
          variants: [],
        });
      }
      const group = map.get(key)!;
      if (!group.image && v.image) group.image = v.image;
      group.variants.push(v);
    }
    // Sort sizes within each color: M -> L -> XL -> others
    const sizeRank = (s?: string) => {
      const u = (s || "").toUpperCase();
      if (u === "M") return 1;
      if (u === "L") return 2;
      if (u === "XL") return 3;
      return 4;
    };
    for (const g of map.values()) {
      g.variants.sort((a, b) => sizeRank(a.size) - sizeRank(b.size));
    }
    return Array.from(map.values());
  }, [product.variants]);

  const handleVariantChange = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    if (variant.image) {
      const imgIdx = product.images.indexOf(variant.image);
      if (imgIdx > -1) {
        setActiveImageIndex(imgIdx);
      }
    }
  };

  const handleAddToCart = () => {
    if (!isAvailable) return;

    addToCart(
      {
        id: `${product.id}-${selectedVariant.id}`,
        productId: product.id,
        variantId: selectedVariant.id,
        slug: product.slug,
        title: product.title,
        image: product.images[activeImageIndex] || product.images[0],
        price: currentPrice,
        originalPrice: currentOriginalPrice,
        selectedColor: selectedVariant.colorName,
        selectedSize: selectedVariant.size,
        inStock: isAvailable,
      },
      quantity
    );

    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (!isAvailable) return;
    handleAddToCart();
    router.push(`/${locale}/checkout`);
  };

  // WhatsApp prefilled message
  const whatsappText = encodeURIComponent(
    `Hello EXPLODE! I am interested in purchasing "${product.title.en}" (Variant: ${
      selectedVariant.name.en || selectedVariant.size || "Standard"
    }) priced at ৳${currentPrice}. Please provide order details.`
  );
  const whatsappUrl = `https://wa.me/8801999101157?text=${whatsappText}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Left: Compact Gallery */}
      <div className="lg:col-span-5 space-y-3 max-w-md mx-auto w-full">
        {/* Main Image Frame */}
        <div
          onTouchStart={(e) => {
            dragStartX.current = e.touches[0].clientX;
            didDrag.current = false;
          }}
          onTouchEnd={(e) => {
            if (dragStartX.current === null) return;
            const diff = dragStartX.current - e.changedTouches[0].clientX;
            if (Math.abs(diff) > 20) {
              didDrag.current = true;
              if (diff > 0) goToNextImage();
              else goToPrevImage();
            }
            dragStartX.current = null;
          }}
          onMouseDown={(e) => {
            dragStartX.current = e.clientX;
            didDrag.current = false;
          }}
          onMouseUp={(e) => {
            if (dragStartX.current === null) return;
            const diff = dragStartX.current - e.clientX;
            if (Math.abs(diff) > 20) {
              didDrag.current = true;
              if (diff > 0) goToNextImage();
              else goToPrevImage();
            }
            dragStartX.current = null;
          }}
          onClick={() => {
            if (didDrag.current) {
              didDrag.current = false;
              return;
            }
            const currentImg = product.images[activeImageIndex] || product.images[0];
            if (currentImg) {
              setZoomImage(currentImg);
              setZoomLevel(1.5);
            }
          }}
          className="relative aspect-4/5 w-full bg-white rounded-2xl overflow-hidden border border-[#D7C5A5]/40 shadow-xs cursor-grab active:cursor-grabbing group select-none touch-pan-y"
        >
          <Image
            src={product.images[activeImageIndex] || product.images[0]}
            alt={product.title[locale]}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 40vw"
            className="object-contain object-center transition-opacity duration-150 pointer-events-none"
          />

          {/* Preload adjacent next & previous images for instant swipe */}
          {product.images.length > 1 && (
            <div className="hidden" aria-hidden="true">
              <Image
                src={product.images[(activeImageIndex + 1) % product.images.length]}
                alt=""
                width={600}
                height={750}
                priority
              />
              <Image
                src={
                  product.images[
                    (activeImageIndex - 1 + product.images.length) % product.images.length
                  ]
                }
                alt=""
                width={600}
                height={750}
                priority
              />
            </div>
          )}

          {/* Left / Right Carousel Arrow Buttons */}
          {product.images.length > 1 && (
            <>
              <button
                type="button"
                onClick={goToPrevImage}
                aria-label="Previous image"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#292B26] shadow-sm flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToNextImage}
                aria-label="Next image"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/85 hover:bg-white text-[#292B26] shadow-sm flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const currentImg = product.images[activeImageIndex] || product.images[0];
              if (currentImg) {
                setZoomImage(currentImg);
                setZoomLevel(1.5);
              }
            }}
            aria-label="Zoom image"
            className="absolute top-3 left-3 p-2.5 rounded-full backdrop-blur-md bg-white/85 text-[#292B26] hover:bg-white hover:text-[#68734B] transition-all shadow-xs cursor-pointer flex items-center gap-1.5 text-[11px] font-semibold"
            title={locale === "bn" ? "জুম করে দেখুন" : "Zoom texture"}
          >
            <Maximize2 className="w-4 h-4" />
            <span className="hidden sm:inline">{locale === "bn" ? "জুম" : "Zoom"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
            className={`absolute top-4 right-4 p-3 rounded-full backdrop-blur-md transition-all shadow-xs cursor-pointer ${
              isInWishlist
                ? "bg-[#68734B] text-white"
                : "bg-white/80 text-[#292B26] hover:bg-white hover:text-[#68734B]"
            }`}
          >
            <Heart className={`w-5 h-5 ${isInWishlist ? "fill-current" : ""}`} />
          </button>
        </div>

        {/* Thumbnail Selector */}
        {product.images.length > 1 && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
            {product.images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveImageIndex(idx);
                  const matchedGroup = colorGroups.find((g) => g.image === img);
                  if (matchedGroup) {
                    setColorModalColor(matchedGroup.colorName.en);
                  }
                }}
                className={`relative w-16 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  activeImageIndex === idx
                    ? "border-[#68734B] ring-2 ring-[#68734B]/30"
                    : "border-transparent opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={img}
                  alt={`${product.title[locale]} thumbnail ${idx + 1}`}
                  fill
                  loading="lazy"
                  sizes="64px"
                  className="object-contain"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Product Buy Box and Details */}
      <div className="lg:col-span-7 space-y-5">
        {/* Category and Title */}
        <div>
          <Link
            href={`/${locale}/category/${product.categorySlug}`}
            className="text-xs uppercase tracking-widest text-[#68734B] font-bold hover:underline"
          >
            {product.categoryName[locale]}
          </Link>
          <h1 className="font-serif-heading text-2xl sm:text-3xl font-bold text-[#292B26] mt-1.5 leading-snug">
            {product.title[locale]}
          </h1>
          <p className="text-xs text-[#77786F] mt-1">
            {t.product.sku}: <span className="font-mono">{selectedVariant.sku}</span>
          </p>
        </div>

        {/* Pricing */}
        <div className="flex items-baseline gap-3 p-4 bg-white rounded-2xl border border-[#D7C5A5]/40">
          <span className="text-2xl sm:text-3xl font-extrabold text-[#465137]">
            {formatPrice(currentPrice, locale)}
          </span>
          {currentOriginalPrice && (
            <span className="text-base text-[#77786F] line-through font-medium">
              {formatPrice(currentOriginalPrice, locale)}
            </span>
          )}
          
        </div>

        {/* Short Summary */}
        <p className="text-sm text-[#77786F] leading-relaxed">
          {product.shortDescription[locale]}
        </p>

        {/* Color Selection (Clean Color-Only Grid; tapping opens Size and Order Pop-up) */}
        {colorGroups.length > 0 && (
          <div className="space-y-3 border-t border-[#D7C5A5]/30 pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#465137]">
                {locale === "bn" ? "রং নির্বাচন করুন:" : "Select Color:"}
              </label>
              <span className="text-xs text-[#68734B] font-semibold">
                {selectedVariant.colorName?.[locale] || ""} ({selectedVariant.size})
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {colorGroups.map((group) => {
                const isColorSelected =
                  (selectedVariant.colorName?.en || "Default") === group.colorName.en;
                const allOutOfStock = group.variants.every((v) => !v.inStock);

                return (
                  <button
                    key={group.colorName.en}
                    type="button"
                    onClick={() => {
                      const firstAvailable =
                        group.variants.find((v) => v.inStock) || group.variants[0];
                      if (firstAvailable) {
                        handleVariantChange(firstAvailable);
                      }
                      setColorModalColor(group.colorName.en);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      isColorSelected
                        ? "border-[#68734B] bg-[#68734B]/10 text-[#465137] ring-1 ring-[#68734B]"
                        : "border-[#D7C5A5]/60 bg-white hover:border-[#68734B] text-[#292B26]"
                    } ${allOutOfStock ? "opacity-55" : ""}`}
                  >
                    {group.image ? (
                      <div className="relative w-6 h-6 rounded-md overflow-hidden border border-[#D7C5A5] shrink-0">
                        <Image
                          src={group.image}
                          alt={group.colorName[locale]}
                          fill
                          loading="lazy"
                          sizes="32px"
                          className="object-contain"
                        />
                      </div>
                    ) : group.colorHex ? (
                      <span
                        className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: group.colorHex }}
                      />
                    ) : null}
                    <span className="font-semibold">{group.colorName[locale]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quantity Selector and Stock Indicator */}
        <div className="flex items-center gap-4 pt-2">
          <div className="flex items-center border border-[#D7C5A5]/60 rounded-full bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#292B26] hover:bg-[#FAF7F2] font-bold text-sm"
            >
              -
            </button>
            <span className="w-10 text-center font-bold text-sm text-[#292B26]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity(quantity + 1)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#292B26] hover:bg-[#FAF7F2] font-bold text-sm"
            >
              +
            </button>
          </div>

          <div className="text-xs">
            {isAvailable ? (
              <span className="inline-flex items-center gap-1.5 text-[#68734B] font-semibold">
                <Check className="w-4 h-4" />
                <span>{t.common.inStock}</span>
              </span>
            ) : (
              <span className="text-red-600 font-semibold">
                {t.common.outOfStock}
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons: Add to Cart and Buy Now */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!isAvailable}
              className={`flex-1 py-3.5 px-6 rounded-full font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
                justAdded
                  ? "bg-[#465137] text-white"
                  : "bg-[#68734B] hover:bg-[#465137] text-white"
              } ${!isAvailable ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4 text-[#D7C5A5]" />
                  <span>{t.common.addedToCart}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isAvailable ? t.common.addToCart : t.common.outOfStock}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!isAvailable}
              className={`flex-1 py-3.5 px-6 rounded-full font-semibold text-sm flex items-center justify-center gap-2 bg-[#292B26] hover:bg-[#1A1C18] text-white shadow-md transition-all cursor-pointer ${
                !isAvailable ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <Zap className="w-4 h-4 text-[#D7C5A5]" />
              <span>{t.common.buyNow}</span>
            </button>
          </div>

          {/* WhatsApp Direct Order Button */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-6 rounded-full border border-[#68734B] bg-white hover:bg-[#68734B]/5 text-[#465137] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#68734B]" />
            <span>{t.common.whatsappOrder}</span>
          </a>
        </div>

        {/* Product Attributes Accordion / Cards */}
        <div className="space-y-3 pt-4 border-t border-[#D7C5A5]/30 text-xs">
          {/* Material and Fabric */}
          <div className="bg-white p-3.5 rounded-xl border border-[#D7C5A5]/40 space-y-1">
            <span className="font-bold text-[#465137] block">
              {t.product.fabricMaterial}:
            </span>
            <p className="text-[#77786F]">{product.material[locale]}</p>
          </div>

          {/* Measurements */}
          {product.measurements && (
            <div className="bg-white p-3.5 rounded-xl border border-[#D7C5A5]/40 space-y-1">
              <span className="font-bold text-[#465137] block">
                {t.product.measurements}:
              </span>
              <p className="text-[#77786F]">{product.measurements[locale]}</p>
            </div>
          )}

          {/* Delivery and Returns Info */}
          <div className="bg-[#FAF7F2] p-3.5 rounded-xl border border-[#D7C5A5]/40 space-y-2">
            <div className="flex items-center gap-2 text-[#465137] font-semibold">
              <Truck className="w-4 h-4 text-[#68734B]" />
              <span>{t.product.deliveryReturn}</span>
            </div>
            <ul className="text-[#77786F] space-y-1 list-disc list-inside">
              <li>{t.product.dhakaDelivery}</li>
              <li>{t.product.outsideDhakaDelivery}</li>
              <li>{t.product.returnPolicy}</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Stock Out Pop-out Modal */}
      {stockOutVariantName && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setStockOutVariantName(null)}
        >
          <div
            className="max-w-xs w-full bg-white rounded-2xl p-5 shadow-2xl border border-red-200 text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
              !
            </div>
            <h3 className="font-serif-heading font-bold text-base text-[#292B26]">
              {locale === "bn" ? "স্টক শেষ!" : "Stock Out"}
            </h3>
            <p className="text-xs text-[#77786F]">
              {locale === "bn"
                ? `দুঃখিত, "${stockOutVariantName}" বর্তমানে স্টকে নেই। অনুগ্রহ করে অন্য কালার বা সাইজ বেছে নিন।`
                : `Sorry, "${stockOutVariantName}" is currently out of stock. Please choose another color or size.`}
            </p>
            <button
              type="button"
              onClick={() => setStockOutVariantName(null)}
              className="w-full py-2 rounded-full bg-[#465137] hover:bg-[#68734B] text-white text-xs font-bold cursor-pointer"
            >
              {locale === "bn" ? "ঠিক আছে" : "Okay"}
            </button>
          </div>
        </div>
      )}

      {/* Color and Size Quick-Pick Pop-up Modal */}
      {colorModalColor && (() => {
        const activeGroup = colorGroups.find((g) => g.colorName.en === colorModalColor);
        if (!activeGroup) return null;
        const modalImg = activeGroup.image || product.images[activeImageIndex] || product.images[0];

        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
            onClick={() => setColorModalColor(null)}
          >
            <div
              className="relative max-w-sm w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#D7C5A5]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setColorModalColor(null)}
                className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center shadow-md cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>

              <div className="px-4 py-2.5 bg-[#FAF7F2] border-b border-[#D7C5A5]/40 pr-12">
                <span className="text-xs font-bold uppercase tracking-wider text-[#465137] line-clamp-1">
                  {activeGroup.colorName[locale]}
                </span>
              </div>

              <div className="relative aspect-square w-full bg-[#FAF7F2]">
                <Image
                  src={modalImg}
                  alt={activeGroup.colorName[locale]}
                  fill
                  className="object-contain"
                  unoptimized={modalImg.startsWith("http")}
                />
              </div>

              {/* Size Selection inside Pop-up */}
              <div className="p-3.5 space-y-3 bg-white border-t border-[#D7C5A5]/30">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#465137]">
                      {locale === "bn" ? "সাইজ বেছে নিন:" : "Choose Size:"}
                    </span>
                    <span className="text-[10px] text-[#77786F]">
                      {locale === "bn"
                        ? "M: ২৮\"/৩০\" • L: ২৮\"/৩২\" • XL: ৩২\"/৩৬\""
                        : "M: 28\"/30\" • L: 28\"/32\" • XL: 32\"/36\""}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {activeGroup.variants.map((v) => {
                      const isSel = selectedVariant.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            if (!v.inStock) {
                              setStockOutVariantName(v.name[locale]);
                              return;
                            }
                            handleVariantChange(v);
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                            isSel
                              ? "border-[#68734B] bg-[#68734B]/10 text-[#465137] ring-1 ring-[#68734B]"
                              : "border-[#D7C5A5]/60 bg-white hover:border-[#68734B] text-[#292B26]"
                          } ${!v.inStock ? "opacity-50 bg-gray-50" : ""}`}
                        >
                          <span>{v.size || "Standard"}</span>
                          <span className="font-bold text-[#465137]">
                            {v.inStock ? formatPrice(v.price, locale) : "Stock Out"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add to Cart, Proceed, Keep Shopping */}
                <div className="flex flex-col gap-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => {
                        handleAddToCart();
                        setColorModalColor(null);
                      }}
                      className="py-2 px-3 rounded-full bg-[#68734B] hover:bg-[#465137] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{t.common.addToCart}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => {
                        setColorModalColor(null);
                        handleBuyNow();
                      }}
                      className="py-2 px-3 rounded-full bg-[#292B26] hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 text-[#D7C5A5]" />
                      <span>{locale === "bn" ? "অর্ডার করুন" : "Proceed"}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setColorModalColor(null)}
                    className="w-full py-1.5 rounded-full border border-[#D7C5A5] text-[11px] font-semibold text-[#465137] hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    {locale === "bn" ? "শপিং চালিয়ে যান" : "Keep Shopping"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Magnifying Fabric Texture Zoom Modal (Compact Pop-up) */}
      {zoomImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="relative max-w-sm w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#D7C5A5]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prominent Cross Button on Top-Right Corner */}
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute top-2.5 right-2.5 z-30 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center shadow-md cursor-pointer"
              title="Close"
              aria-label="Close Zoom"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="px-3.5 py-2.5 bg-[#FAF7F2] border-b border-[#D7C5A5]/40 flex items-center justify-between pr-12">
              <span className="text-[11px] font-bold text-[#465137]">
                {locale === "bn" ? "জুম" : "Zoom"} ({Math.round(zoomLevel * 100)}%)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                  className="p-1.5 rounded-full bg-white border border-[#D7C5A5] text-[#465137] hover:bg-[#FAF7F2] cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                  className="p-1.5 rounded-full bg-white border border-[#D7C5A5] text-[#465137] hover:bg-[#FAF7F2] cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="relative h-[340px] sm:h-[380px] w-full bg-[#FAF7F2] overflow-auto">
              <div
                className="relative w-full h-full transition-transform duration-200 origin-center"
                style={{ transform: `scale(${zoomLevel})` }}
              >
                <Image
                  src={zoomImage}
                  alt={product.title[locale]}
                  fill
                  className="object-contain"
                  unoptimized={zoomImage.startsWith("http")}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
