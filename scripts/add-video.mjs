// Thêm một video mới: tải file lên Cloudflare R2 rồi ghi vào bảng videos trên Neon (không cần qua trang quản trị).
//   node --env-file=.env.local scripts/add-video.mjs <file.mp4> "<tiêu đề>" <slug-danh-mục>
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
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

const ext = extname(basename(file)).slice(1).toLowerCase() || "mp4";
const key = `videos/${id}-${Date.now().toString(36)}.${ext}`;
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
});
await s3.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Body: readFileSync(file), ContentType: "video/mp4" }));
const url = `${process.env.R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
const size = statSync(file).size;
await sql`INSERT INTO videos (id, title, category, url, size) VALUES (${id}, ${title}, ${category}, ${url}, ${size})`;
console.log("Đã thêm:", id, url);
