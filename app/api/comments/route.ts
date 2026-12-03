import { NextResponse } from "next/server";
import { readVideos, checkPassword, denied } from "@/lib/store";
import { listComments, addComment, setCommentStatus, deleteComment } from "@/lib/db";

export const dynamic = "force-dynamic";

const valid = async (id: unknown): Promise<boolean> =>
  typeof id === "string" && (await readVideos()).some((v) => v.id === id);

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!(await valid(id))) return NextResponse.json({ error: "Video không tồn tại" }, { status: 404 });
  return NextResponse.json(await listComments(id as string));
}

export async function POST(request: Request) {
  const { id, author, text, time } = await request.json();
  if (!(await valid(id)) || typeof text !== "string" || !text.trim()) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const c = await addComment(
    id,
    String(author || "Ẩn danh").slice(0, 50),
    text.trim().slice(0, 2000),
    Math.max(0, Number(time) || 0),
  );
  return NextResponse.json(c);
}

// Đổi trạng thái góp ý (chưa thực hiện / hoàn thành), cần mật khẩu quản trị
export async function PATCH(request: Request) {
  const { id, commentId, status, password } = await request.json();
  if (!checkPassword(password)) return denied();
  if (!(await valid(id)) || typeof commentId !== "string" || (status !== "open" && status !== "done"))
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  await setCommentStatus(id, commentId, status);
  return NextResponse.json({ ok: true });
}

// Xoá góp ý cần mật khẩu quản trị
export async function DELETE(request: Request) {
  const { id, commentId, password } = await request.json();
  if (!checkPassword(password)) return denied();
  if (!(await valid(id)) || typeof commentId !== "string") return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  await deleteComment(id, commentId);
  return NextResponse.json({ ok: true });
}
