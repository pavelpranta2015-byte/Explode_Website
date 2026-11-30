import { Product, Category, Review, Order, Customer, Coupon } from "@/types";
import { REVIEWS } from "@/data/reviews";
import { dbService } from "@/services/dbService";

export { couponService } from "@/services/couponService";
export { orderService } from "@/services/orderService";

export interface ProductFilterParams {
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  color?: string;
  inStockOnly?: boolean;
  searchQuery?: string;
  sortBy?: "featured" | "price-asc" | "price-desc" | "newest" | "bestseller";
}

export const productService = {
  async getAllProducts(filters?: ProductFilterParams): Promise<Product[]> {
    let result = await dbService.getProducts();

    if (filters?.categorySlug) {
      result = result.filter((p) => p.categorySlug === filters.categorySlug);
    }

    if (filters?.searchQuery) {
      const q = filters.searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title.en.toLowerCase().includes(q) ||
          p.title.bn.toLowerCase().includes(q) ||
          p.categoryName.en.toLowerCase().includes(q) ||
          p.categoryName.bn.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (filters?.minPrice !== undefined) {
      result = result.filter((p) => p.price >= filters.minPrice!);
    }

    if (filters?.maxPrice !== undefined) {
      result = result.filter((p) => p.price <= filters.maxPrice!);
    }

    if (filters?.size) {
      result = result.filter((p) => p.availableSizes.includes(filters.size!));
    }

    if (filters?.inStockOnly) {
      result = result.filter((p) => p.inStock);
    }

    if (filters?.sortBy) {
      switch (filters.sortBy) {
        case "price-asc":
          result.sort((a, b) => a.price - b.price);
          break;
        case "price-desc":
          result.sort((a, b) => b.price - a.price);
          break;
        case "newest":
          result.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
          break;
        case "bestseller":
          result.sort((a, b) => (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0));
          break;
        case "featured":
        default:
          result.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
          break;
      }
    }

    return result;
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const products = await dbService.getProducts();
    const product = products.find((p) => p.slug === slug);
    return product || null;
  },

  async getRelatedProducts(categorySlug: string, currentProductId: string, limit = 4): Promise<Product[]> {
    const products = await dbService.getProducts();
    return products
      .filter((p) => p.categorySlug === categorySlug && p.id !== currentProductId)
      .slice(0, limit);
  },

  async getFeaturedProducts(limit = 6): Promise<Product[]> {
    const products = await dbService.getProducts();
    return products.filter((p) => p.isFeatured || p.isBestSeller).slice(0, limit);
  },

  async getNewArrivals(limit = 6): Promise<Product[]> {
    const products = await dbService.getProducts();
    return products.filter((p) => p.isNewArrival).slice(0, limit);
  },

  async getBestSellers(limit = 6): Promise<Product[]> {
    const products = await dbService.getProducts();
    return products.filter((p) => p.isBestSeller).slice(0, limit);
  },
};

export const categoryService = {
  async getAllCategories(): Promise<Category[]> {
    return await dbService.getCategories();
  },

  async getCategoryBySlug(slug: string): Promise<Category | null> {
    const categories = await dbService.getCategories();
    const category = categories.find((c) => c.slug === slug);
    return category || null;
  },

  async getFeaturedCategories(): Promise<Category[]> {
    const categories = await dbService.getCategories();
    return categories.filter((c) => c.featured);
  },
};

export const reviewService = {
  async getAllReviews(): Promise<Review[]> {
    return REVIEWS;
  },
};
