import React from "react";
import Link from "next/link";
import { Locale } from "@/types";
import { ArrowRight, Calendar, Gift } from "lucide-react";

interface AnniversarySaleBannerProps {
  locale: Locale;
}

export const AnniversarySaleBanner: React.FC<AnniversarySaleBannerProps> = ({
  locale,
}) => {
  return (
    <section className="py-5 sm:py-7 bg-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#881337] via-[#B91C1C] to-[#9F1239] border border-amber-300/40 shadow-lg">
          {/* Subtle decorative gold & rose accents */}
          <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-amber-400/15 pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />

          <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-7 flex flex-col md:flex-row items-center justify-between gap-5">
            {/* Left: Anniversary Message */}
            <div className="text-center md:text-left space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-200">
                <span>
                  {locale === "bn"
                    ? "আমাদের সাথে থাকার জন্য ধন্যবাদ!"
                    : "Thank you for being with us!"}
                </span>
              </div>

              <h2 className="font-serif-heading text-2xl sm:text-3xl font-bold text-white leading-tight">
                {locale === "bn"
                  ? "৭ম প্রতিষ্ঠাবার্ষিকী সেল"
                  : "7th Anniversary Sale"}
              </h2>

              <p className="text-xs sm:text-sm text-rose-100">
                {locale === "bn"
                  ? "বিশেষ সাশ্রয়ের সাথে আমাদের পথচলা উদযাপন করুন!"
                  : "Celebrate our journey together with special savings!"}
              </p>
            </div>

            {/* Center: Discount Ticket & Date */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="px-5 py-2.5 rounded-2xl bg-black/25 text-white border border-dashed border-amber-300/80 text-center shadow-sm animate-pulse">
                <span className="block text-[10px] uppercase tracking-wider text-amber-200 font-semibold">
                  {locale === "bn" ? "উপভোগ করুন" : "Enjoy"}
                </span>
                <span className="text-lg sm:text-xl font-extrabold text-amber-300 tracking-tight">
                  5% <span className="text-xs font-semibold text-white">to</span> 15% OFF
                </span>
              </div>

              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 backdrop-blur-xs border border-white/25 text-xs text-white font-medium">
                <Calendar className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {locale === "bn"
                    ? "১লা জানুয়ারি, ২০২৭ পর্যন্ত"
                    : "Until January 1st, 2027"}
                </span>
              </div>
            </div>

            {/* Right: CTA */}
            <Link
              href={`/${locale}/shop?sale=true`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-[#292B26] text-xs sm:text-sm font-extrabold shadow-md transition-all shrink-0 group"
            >
              <Gift className="w-4 h-4 text-[#881337]" />
              <span>{locale === "bn" ? "শপিং করুন" : "Shop Sale"}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
