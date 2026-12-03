import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 (tương thích S3). Cấu hình trong biến môi trường:
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   R2_PUBLIC_URL: địa chỉ công khai của bucket, ví dụ https://pub-xxxx.r2.dev (không có dấu / cuối)
const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`Thiếu biến môi trường ${name}`);
  return v;
};

let client: S3Client | undefined;
const r2 = () =>
  (client ??= new S3Client({
    region: "auto",
    endpoint: `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
  }));

const publicBase = () => env("R2_PUBLIC_URL").replace(/\/$/, "");

// URL ký sẵn để trình duyệt PUT thẳng file lên R2 (hết hạn sau 1 giờ)
export async function presignUpload(key: string, contentType: string) {
  const uploadUrl = await getSignedUrl(
    r2(),
    new PutObjectCommand({ Bucket: env("R2_BUCKET"), Key: key, ContentType: contentType }),
    { expiresIn: 3600 },
  );
  return { uploadUrl, url: `${publicBase()}/${key}` };
}

// Xoá file theo URL công khai. URL không thuộc R2 (ví dụ /videos/... trong public) thì bỏ qua.
export async function deleteByUrl(url: string) {
  const base = publicBase();
  if (!url.startsWith(`${base}/`)) return;
  const key = decodeURIComponent(url.slice(base.length + 1));
  await r2().send(new DeleteObjectCommand({ Bucket: env("R2_BUCKET"), Key: key }));
}
