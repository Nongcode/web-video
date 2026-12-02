
export type Category = { slug: string; name: string; icon: string; color: string };

// Danh mục cố định trong code. Thêm danh mục mới: thêm một dòng ở đây rồi deploy lại.
export const categories: Category[] = [
  { slug: "xe", name: "Danh mục xe", icon: "🚚", color: "#2563eb" },
  { slug: "chung", name: "Danh mục chung", icon: "📚", color: "#d97706" },
  { slug: "app-dien-thoai", name: "App điện thoại", icon: "📱", color: "#0891b2" },
  { slug: "app-may-tinh", name: "App máy tính", icon: "💻", color: "#0d9488" },
  { slug: "phan-chia-thi-truong", name: "Danh mục kế hoạch", icon: "📋", color: "#9333ea" },
  { slug: "yeu-cau-hang-hoa", name: "Yêu cầu hàng hóa", icon: "📦", color: "#0284c7" },
  { slug: "quan-ly-phong-hop", name: "Quản lý phòng họp", icon: "🏢", color: "#be185d" },
];

export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug);
