export const orderService = {
  async trackOrder(orderNumber: string, phone: string): Promise<{
    found: boolean;
    order?: any;
    statusText?: string;
    message?: string;
  }> {
    const trimmedNum = orderNumber.trim().toUpperCase();
    const trimmedPhone = phone.trim();

    if (!trimmedNum || !trimmedPhone) {
      return { found: false };
    }

    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: trimmedNum,
          phone: trimmedPhone,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.found) {
        return { found: false, message: data?.message };
      }

      return {
        found: true,
        order: data.order,
      };
    } catch (err) {
      console.error("Order tracking error:", err);
      return { found: false };
    }
  },
};
