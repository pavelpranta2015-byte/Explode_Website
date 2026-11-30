import { Coupon } from "@/types";

export const couponService = {
  async validateCoupon(code: string): Promise<Coupon | null> {
    const coupons: Coupon[] = [
      {
        code: "EXPLODE10",
        discountType: "percentage",
        discountValue: 10,
        minOrderAmount: 1000,
        description: {
          en: "10% off on modest orders above ৳1,000",
          bn: "১,০০০ টাকার অর্ডারে ১০% বিশেষ ছাড়",
        },
        isValid: true,
      },
      {
        code: "WELCOME100",
        discountType: "fixed",
        discountValue: 100,
        minOrderAmount: 1200,
        description: {
          en: "৳100 flat discount for our beloved sisterhood",
          bn: "১,২০০ টাকার অর্ডারে ১০০ টাকা ক্যাশ ছাড়",
        },
        isValid: true,
      },
    ];

    const match = coupons.find(
      (c) => c.code.toUpperCase() === code.trim().toUpperCase()
    );
    return match || null;
  },
};
