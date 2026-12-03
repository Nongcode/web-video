# Web video HDSD

Next.js trên Vercel. Dữ liệu nằm trong Postgres (Neon), file video nằm trong Cloudflare R2 (bucket công khai):
- Bảng `videos`: danh sách video (tiêu đề, danh mục, đường dẫn file, trạng thái duyệt)
- Bảng `comments`: góp ý của từng video (có mốc thời gian và trạng thái)
- File video: `videos/<id>-<mã>.<ext>` trên R2

Danh mục cố định trong `lib/categories.ts`.

## Thiết lập lần đầu
1. Cloudflare → R2: tạo bucket, bật truy cập công khai (r2.dev hoặc tên miền riêng), thêm CORS cho phép PUT từ domain của web, và tạo API token (Object Read & Write) cho bucket.
   Biến môi trường trên Vercel: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`.
2. Settings → Environment Variables: `ADMIN_PASSWORD`.
3. Redeploy.
4. Nạp danh sách video vào Neon (chạy một lần, cần `DATABASE_URL` trong `.env.local`):
   `vercel env pull .env.local`, rồi `node --env-file=.env.local scripts/seed-videos.mjs`

## Quản trị video
Vào `/admin`, nhập `ADMIN_PASSWORD`:
- **Thêm:** nhập tiêu đề, chọn danh mục, chọn file → Tải lên.
- **Sửa:** đổi tiêu đề hoặc danh mục trong dòng video → Lưu.
- **Xoá:** Xoá video, kèm file và góp ý của nó.

## Chạy local
`npm install` rồi `npm run dev` (cần `.env.local` có `DATABASE_URL` và các biến `R2_*`).
