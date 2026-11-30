import { getPublicSupabaseClient } from "@/lib/supabase/publicClient";
import { Order } from "@/types";

export const orderService = {
  async trackOrder(orderNumber: string, phone: string): Promise<{
    found: boolean;
    order?: any;
    statusText?: string;
  }> {
    const trimmedNum = orderNumber.trim().toUpperCase();
    const cleanPhone = phone.trim().replace(/[^0-9]/g, "");

    try {
      const supabase = getPublicSupabaseClient();
      if (!supabase) return { found: false };

      let query = supabase
        .from("orders")
        .select(`
          id,
          order_number,
          status,
          payment_status,
          payment_method,
          delivery_zone,
          delivery_address,
          total_amount,
          created_at,
          customer:customers (
            full_name,
            canonical_phone
          ),
          items:order_items (
            snapshot_title,
            snapshot_color,
            snapshot_size,
            unit_price,
            quantity,
            total_price
          )
        `);

      if (trimmedNum) {
        query = query.ilike("order_number", `%${trimmedNum}%`);
      }

      const { data, error } = await query.limit(5);

      if (error || !data || data.length === 0) {
        return { found: false };
      }

      // If phone provided, verify match against order phone
      const matched = (data as any[]).find((o: any) => {
        if (!cleanPhone) return true;
        const oPhone = (o.delivery_address?.phone || o.customer?.canonical_phone || "").replace(/[^0-9]/g, "");
        return oPhone.includes(cleanPhone) || cleanPhone.includes(oPhone);
      });

      if (!matched) {
        return { found: false };
      }

      const statusMap: Record<string, string> = {
        pending: "Order Placed — Processing in Packaging Hub",
        confirmed: "Confirmed — Handover to Courier within 24 hours",
        shipped: "In Transit with Courier Partner",
        delivered: "Successfully Delivered to Customer",
        cancelled: "Cancelled",
      };

      const m = matched as any;

      return {
        found: true,
        order: {
          orderNumber: m.order_number,
          customerPhone: m.delivery_address?.phone || m.customer?.canonical_phone,
          status: m.status,
          totalAmount: m.total_amount,
          createdAt: m.created_at,
          items: m.items,
        },
        statusText: statusMap[m.status] || "Processing",
      };
    } catch {
      return { found: false };
    }
  },
};
