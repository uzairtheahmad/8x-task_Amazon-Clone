/**
 * Database types for supabase-js, matching supabase/migrations.
 * Regenerate with:
 *   npx supabase gen types typescript --project-id <ref> > src/lib/supabase/types.ts
 * (kept hand-written here so the repo type-checks without a linked project).
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string };

export type OrderStatus = "pending_payment" | "paid" | "payment_failed" | "cancelled" | "fulfilled";
export type PaymentStatus = "unpaid" | "paid" | "failed" | "cancelled" | "expired" | "refunded";

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: Timestamps & {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          image_url: string | null;
          parent_id: string | null;
          sort_order: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      products: {
        Row: Timestamps & {
          id: string;
          slug: string;
          name: string;
          brand: string | null;
          description: string;
          category_id: string;
          price_cents: number;
          compare_at_cents: number | null;
          currency: string;
          rating: number;
          review_count: number;
          attributes: Json;
          tags: string[];
          is_featured: boolean;
          is_active: boolean;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: "products_category_id_fkey"; columns: ["category_id"]; isOneToOne: false; referencedRelation: "categories"; referencedColumns: ["id"] },
        ];
      };
      product_images: {
        Row: Timestamps & { id: string; product_id: string; url: string; alt: string; sort_order: number };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: "product_images_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      product_variants: {
        Row: Timestamps & {
          id: string;
          product_id: string;
          sku: string;
          name: string;
          options: Json;
          price_cents: number | null;
          stock: number;
          sort_order: number;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: "product_variants_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ];
      };
      profiles: {
        Row: Timestamps & { id: string; full_name: string | null; updated_at: string };
        Insert: { id: string; full_name?: string | null };
        Update: { full_name?: string | null };
        Relationships: [];
      };
      cart_items: {
        Row: Timestamps & { user_id: string; variant_id: string; quantity: number; updated_at: string };
        Insert: { user_id: string; variant_id: string; quantity: number };
        Update: { quantity?: number };
        Relationships: [
          { foreignKeyName: "cart_items_variant_id_fkey"; columns: ["variant_id"]; isOneToOne: false; referencedRelation: "product_variants"; referencedColumns: ["id"] },
        ];
      };
      orders: {
        Row: Timestamps & {
          id: string;
          order_number: string;
          user_id: string | null;
          email: string;
          status: OrderStatus;
          payment_status: PaymentStatus;
          currency: string;
          subtotal_cents: number;
          shipping_cents: number;
          tax_cents: number;
          total_cents: number;
          shipping_method: string;
          shipping_name: string;
          shipping_phone: string | null;
          shipping_address: Json;
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          stock_reserved: boolean;
          paid_at: string | null;
          updated_at: string;
        };
        Insert: {
          user_id?: string | null;
          email: string;
          subtotal_cents: number;
          shipping_cents: number;
          tax_cents?: number;
          total_cents: number;
          shipping_method: string;
          shipping_name: string;
          shipping_phone?: string | null;
          shipping_address: Json;
        };
        Update: {
          status?: OrderStatus;
          payment_status?: PaymentStatus;
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          paid_at?: string | null;
        };
        Relationships: [];
      };
      order_items: {
        Row: Timestamps & {
          id: string;
          order_id: string;
          product_id: string | null;
          variant_id: string | null;
          product_name: string;
          product_slug: string | null;
          variant_name: string;
          sku: string;
          image_url: string | null;
          unit_price_cents: number;
          quantity: number;
          line_total_cents: number;
        };
        Insert: {
          order_id: string;
          product_id: string | null;
          variant_id: string | null;
          product_name: string;
          product_slug: string | null;
          variant_name: string;
          sku: string;
          image_url: string | null;
          unit_price_cents: number;
          quantity: number;
          line_total_cents: number;
        };
        Update: never;
        Relationships: [
          { foreignKeyName: "order_items_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
        ];
      };
      payment_events: {
        Row: Timestamps & { stripe_event_id: string; type: string; order_id: string | null };
        Insert: { stripe_event_id: string; type: string; order_id?: string | null };
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      search_products: {
        Args: {
          p_query?: string | null;
          p_category_ids?: string[] | null;
          p_brands?: string[] | null;
          p_min_cents?: number | null;
          p_max_cents?: number | null;
          p_min_rating?: number | null;
          p_in_stock?: boolean;
          p_deals?: boolean;
          p_sort?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          slug: string;
          name: string;
          brand: string | null;
          category_id: string;
          price_cents: number;
          compare_at_cents: number | null;
          rating: number;
          review_count: number;
          image_url: string | null;
          image_alt: string | null;
          in_stock: boolean;
          total_count: number;
        }[];
      };
      search_brand_facets: {
        Args: { p_query?: string | null; p_category_ids?: string[] | null };
        Returns: { brand: string; product_count: number }[];
      };
      replace_cart: { Args: { p_lines: Json }; Returns: undefined };
      reserve_order_stock: { Args: { p_order_id: string }; Returns: undefined };
      release_order_stock: { Args: { p_order_id: string }; Returns: undefined };
    };
    Enums: { order_status: OrderStatus; payment_status: PaymentStatus };
    CompositeTypes: { [_ in never]: never };
  };
};
