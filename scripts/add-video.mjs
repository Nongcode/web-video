// Thêm một video mới: tải file lên Vercel Blob rồi ghi vào bảng videos trên Neon (không cần qua trang quản trị).
//   node --env-file=.env.local scripts/add-video.mjs <file.mp4> "<tiêu đề>" <slug-danh-mục>
import { put } from "@vercel/blob";
import { neon } from "@neondatabase/serverless";
import { readFileSync, statSync } from "node:fs";
import { basename, extname } from "node:path";

const [file, title, category] = process.argv.slice(2);
if (!file || !title || !category) throw new Error('Cần: <file> "<tiêu đề>" <danh-mục>');

const slugify = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const id = slugify(title);

const sql = neon(process.env.DATABASE_URL);
const [exists] = await sql`SELECT 1 FROM videos WHERE id = ${id}`;
if (exists) throw new Error(`Id "${id}" đã tồn tại`);

const blob = await put(`videos/${id}${extname(basename(file))}`, readFileSync(file), {
  access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "video/mp4",
});
const size = statSync(file).size;
await sql`INSERT INTO videos (id, title, category, url, size) VALUES (${id}, ${title}, ${category}, ${blob.url}, ${size})`;
console.log("Đã thêm:", id, blob.url);
