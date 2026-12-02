import React from "react";
import Link from "next/link";
import { Locale } from "@/types";
import { ArrowRight, Calendar, Gift, Sparkles } from "lucide-react";

interface AnniversarySaleBannerProps {
  locale: Locale;
}

export const AnniversarySaleBanner: React.FC<AnniversarySaleBannerProps> = ({
  locale,
}) => {
  return (
    <section className="py-6 sm:py-8 bg-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-white border border-[#D7C5A5]/60 shadow-sm">
          {/* Subtle decorative olive & gold accents */}
          <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#465137]/10 pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-[#D7C5A5]/20 pointer-events-none" />

          <div className="relative z-10 px-5 py-6 sm:px-8 sm:py-7 flex flex-col md:flex-row items-center justify-between gap-5">
            {/* Left: Anniversary Message */}
            <div className="text-center md:text-left space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#68734B]">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {locale === "bn"
                    ? "আমাদের সাথে থাকার জন্য ধন্যবাদ!"
                    : "Thank you for being with us!"}
                </span>
              </div>

              <h2 className="font-serif-heading text-2xl sm:text-3xl font-bold text-[#465137] leading-tight">
                {locale === "bn"
                  ? "৭ম প্রতিষ্ঠাবার্ষিকী সেল"
                  : "7th Anniversary Sale"}
              </h2>

              <p className="text-xs sm:text-sm text-[#77786F]">
                {locale === "bn"
                  ? "বিশেষ সাশ্রয়ের সাথে আমাদের পথচলা উদযাপন করুন!"
                  : "Celebrate our journey together with special savings!"}
              </p>
            </div>

            {/* Center: Discount Ticket & Date */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="px-5 py-2.5 rounded-2xl bg-[#465137] text-white border border-dashed border-[#D7C5A5]/70 text-center shadow-xs">
                <span className="block text-[10px] uppercase tracking-wider text-[#D7C5A5] font-semibold">
                  {locale === "bn" ? "উপভোগ করুন" : "Enjoy"}
                </span>
                <span className="text-lg sm:text-xl font-extrabold text-amber-400 tracking-tight">
                  5% <span className="text-xs font-semibold text-white">to</span> 15% OFF
                </span>
              </div>

              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#D7C5A5]/60 text-xs text-[#292B26] font-medium">
                <Calendar className="w-4 h-4 text-[#465137] shrink-0" />
                <span>
                  {locale === "bn"
                    ? "১লা জানুয়ারি, ২০২৭ পর্যন্ত"
                    : "Until January 1st, 2027"}
                </span>
              </div>
            </div>

            {/* Right: CTA */}
            <Link
              href={`/${locale}/shop`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#465137] hover:bg-[#68734B] text-white text-xs sm:text-sm font-bold shadow-sm transition-all shrink-0 group"
            >
              <Gift className="w-4 h-4 text-[#D7C5A5]" />
              <span>{locale === "bn" ? "শপিং করুন" : "Shop Sale"}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
