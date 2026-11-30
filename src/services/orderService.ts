import { Order } from "@/types";

export const orderService = {
  async createOrder(orderData: Omit<Order, "id" | "orderNumber" | "createdAt" | "status">): Promise<{ success: boolean; orderNumber: string }> {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const orderNumber = `EX-${randomSuffix}`;

    return {
      success: true,
      orderNumber,
    };
  },

  async trackOrder(orderNumber: string, phone: string): Promise<{
    found: boolean;
    order?: Partial<Order>;
    statusText?: string;
  }> {
    const trimmed = orderNumber.trim().toUpperCase();
    if (trimmed.length >= 4 || phone.length >= 10) {
      return {
        found: true,
        order: {
          orderNumber: trimmed.startsWith("EX-") ? trimmed : `EX-${trimmed}`,
          customerPhone: phone,
          status: "confirmed",
          totalAmount: 1850,
        },
        statusText: "Processing in Dhaka Packaging Hub (Handover to Courier within 24 hours)",
      };
    }
    return { found: false };
  },
};
