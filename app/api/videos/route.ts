import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { categories } from "@/lib/categories";
import { readVideos, checkPassword, denied } from "@/lib/store";
import { addVideo, updateVideo, deleteVideo, openCommentCount } from "@/lib/db";
import type { Video } from "@/lib/videos";

export const dynamic = "force-dynamic";

const okCategory = (c: unknown): c is string => typeof c === "string" && categories.some((x) => x.slug === c);
const okTitle = (t: unknown): t is string => typeof t === "string" && t.trim().length > 0 && t.trim().length <= 200;

// Xoá file trên Blob. Lỗi ở đây không làm hỏng dữ liệu đã xoá trong Postgres, chỉ ghi log.
// File local (/videos/...) không có trên Blob nên bỏ qua.
async function removeFile(url: string) {
  if (!url.startsWith("https://")) return;
  try {
    await del(url);
  } catch (e) {
    console.error("Không xoá được file trên Blob:", url, e);
  }
}

export async function GET() {
  return NextResponse.json(await readVideos(), { headers: { "Cache-Control": "no-store" } });
}

// Thêm video sau khi đã tải file lên Blob
export async function POST(request: Request) {
  const { password, id, title, category, url, size } = await request.json();
  if (!checkPassword(password)) return denied();
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) return NextResponse.json({ error: "Id không hợp lệ" }, { status: 400 });
  if (!okTitle(title) || !okCategory(category) || typeof url !== "string") return NextResponse.json({ error: "Thiếu tiêu đề, danh mục hoặc file" }, { status: 400 });
  if ((await readVideos()).some((v) => v.id === id)) return NextResponse.json({ error: "Id đã tồn tại" }, { status: 409 });
  const v: Video = { id, title: title.trim(), category, url, size: Number(size) || 0, uploadedAt: new Date().toISOString(), approved: false };
  await addVideo(v);
  return NextResponse.json(v);
}

// Sửa tiêu đề, danh mục, trạng thái duyệt hoặc thay file
export async function PATCH(request: Request) {
  const { password, id, title, category, approved, url, size } = await request.json();
  // Duyệt / bỏ duyệt không cần mật khẩu; sửa tiêu đề, danh mục hoặc file thì cần
  const editing = title !== undefined || category !== undefined || url !== undefined;
  if (editing && !checkPassword(password)) return denied();
  if ((title !== undefined && !okTitle(title)) || (category !== undefined && !okCategory(category)) || (approved !== undefined && typeof approved !== "boolean"))
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  if (url !== undefined && typeof url !== "string") return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const old = (await readVideos()).find((v) => v.id === id);
  if (!old) return NextResponse.json({ error: "Không tìm thấy video" }, { status: 404 });
  // Chỉ duyệt khi không còn góp ý nào chưa thực hiện
  if (approved === true && (await openCommentCount(id)) > 0)
    return NextResponse.json({ error: "Còn góp ý chưa thực hiện" }, { status: 409 });
  // Thay file video: đổi url, đặt lại trạng thái duyệt, xoá file cũ
  const replacing = url !== undefined && url !== old.url;
  await updateVideo(id, {
    ...(title !== undefined && { title: title.trim() }),
    ...(category !== undefined && { category }),
    ...(replacing && { url, size: Number(size) || 0, approved: false }),
    ...(!replacing && approved !== undefined && { approved }),
  });
  if (replacing) await removeFile(old.url);
  return NextResponse.json({ ok: true });
}

// Xoá video, file và góp ý của video
export async function DELETE(request: Request) {
  const { password, id } = await request.json();
  if (!checkPassword(password)) return denied();
  const v = (await readVideos()).find((x) => x.id === id);
  if (!v) return NextResponse.json({ error: "Không tìm thấy video" }, { status: 404 });
  await deleteVideo(id);
  await removeFile(v.url);
  return NextResponse.json({ ok: true });
}
