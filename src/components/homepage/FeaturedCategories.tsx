import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Locale, Category } from "@/types";
import { getTranslations } from "@/lib/i18n";
import { ArrowRight } from "lucide-react";

interface FeaturedCategoriesProps {
  categories: Category[];
  locale: Locale;
}

export const FeaturedCategories: React.FC<FeaturedCategoriesProps> = ({
  categories,
  locale,
}) => {
  const t = getTranslations(locale);

  return (
    <section id="categories" className="py-16 md:py-24 bg-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <span className="text-xs uppercase tracking-widest text-[#68734B] font-bold">
            {locale === "bn" ? "এক্সপ্লোড কালেকশন" : "Curated Collections"}
          </span>
          <h2 className="font-serif-heading text-2xl sm:text-3xl md:text-4xl font-bold text-[#292B26]">
            {locale === "bn" ? "জনপ্রিয় ক্যাটাগরিগুলো ব্রাউজ করুন" : "Explore Featured Categories"}
          </h2>
          <p className="text-sm text-[#77786F]">
            {locale === "bn"
              ? "আপনার প্রয়োজনীয় রেডি হিজাব, নামাজ কালেকশন ও মার্জিত পোশাক একনজরে।"
              : "Discover thoughtfully designed modest essentials, from ready-to-wear hijabs to cooling prayer suits."}
          </p>
        </div>

        {/* Categories Grid - Clean Minimalist Style like reference */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-6">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/${locale}/category/${category.slug}`}
              className="group flex flex-col items-center text-center transition-all duration-300 cursor-pointer active:opacity-75 -webkit-tap-highlight-transparent"
            >
              <div className="relative aspect-4/5 w-full bg-[#FAF7F2] rounded-2xl overflow-hidden border border-[#D7C5A5]/40 group-hover:border-[#68734B] shadow-2xs group-hover:shadow-md transition-all pointer-events-none">
                <Image
                  src={category.image}
                  alt={category.name[locale]}
                  fill
                  unoptimized={category.image.startsWith("http")}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="mt-2.5 space-y-0.5 pointer-events-none">
                <h3 className="font-serif-heading text-sm sm:text-base font-bold text-[#292B26] group-hover:text-[#68734B] transition-colors">
                  {category.name[locale]}
                </h3>
                <span className="text-[11px] text-[#77786F] block">
                  {category.itemCount || 5} {locale === "bn" ? "পণ্য" : "items"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
