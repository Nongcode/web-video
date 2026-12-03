import { NextResponse } from "next/server";
import { checkPassword, denied } from "@/lib/store";
import { presignUpload } from "@/lib/r2";

// Cấp URL ký sẵn để trình duyệt tải thẳng file video lên R2 (không đi qua server nên không bị giới hạn kích thước request)
export async function POST(request: Request) {
  const { password, id, ext, contentType } = await request.json();
  if (!checkPassword(password)) return denied();
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) return NextResponse.json({ error: "Id không hợp lệ" }, { status: 400 });
  if (typeof ext !== "string" || !/^[a-z0-9]{1,5}$/i.test(ext)) return NextResponse.json({ error: "Đuôi file không hợp lệ" }, { status: 400 });
  if (typeof contentType !== "string" || !contentType.startsWith("video/")) return NextResponse.json({ error: "Chỉ nhận file video" }, { status: 400 });
  // Thêm hậu tố thời gian để không ghi đè file cũ khi thay video
  const key = `videos/${id}-${Date.now().toString(36)}.${ext.toLowerCase()}`;
  return NextResponse.json(await presignUpload(key, contentType));
}
