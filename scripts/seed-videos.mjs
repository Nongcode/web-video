// Nạp danh sách video từ data/videos.json vào bảng videos trên Neon. Chạy một lần (chạy lại thì bỏ qua video đã có):
//   node --env-file=.env.local scripts/seed-videos.mjs
// Cần DATABASE_URL trong .env.local (lấy bằng `vercel env pull` hoặc từ Neon).
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";

if (!process.env.DATABASE_URL) throw new Error("Thiếu DATABASE_URL trong .env.local");
const sql = neon(process.env.DATABASE_URL);

// Bảng phải khớp với lib/db.ts
await sql`CREATE TABLE IF NOT EXISTS videos (
  seq bigint GENERATED ALWAYS AS IDENTITY,
  id text PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL,
  url text NOT NULL,
  size bigint NOT NULL DEFAULT 0,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  approved boolean NOT NULL DEFAULT false
)`;

const videos = JSON.parse(readFileSync("data/videos.json", "utf8"));
// Thêm ngược thứ tự để video đầu danh sách có seq lớn nhất (hiện trên đầu, như khi thêm mới)
let added = 0;
for (const v of [...videos].reverse()) {
  const rows = await sql`INSERT INTO videos (id, title, category, url, size, uploaded_at)
    VALUES (${v.id}, ${v.title}, ${v.category}, ${v.url}, ${Number(v.size) || 0}, ${v.uploadedAt})
    ON CONFLICT (id) DO NOTHING RETURNING id`;
  added += rows.length;
}
const [{ n }] = await sql`SELECT count(*)::int AS n FROM videos`;
console.log(`Thêm mới ${added} video. Tổng trong Neon: ${n}`);
