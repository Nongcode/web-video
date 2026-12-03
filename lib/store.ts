import { NextResponse } from "next/server";
import { listVideos } from "./db";

// Danh sách video (kèm trạng thái duyệt) lưu trong Postgres. File video vẫn nằm ở Vercel Blob hoặc public/videos.
export const readVideos = () => listVideos();

export const checkPassword = (pw: unknown) => !!process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD;

export const denied = () => NextResponse.json({ error: "Sai mật khẩu" }, { status: 401 });
