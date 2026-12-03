import { list, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import type { Video } from "./videos";
import catalog from "../data/videos.json";

// Chỉ mục video nằm trong Blob (index/videos.json). Video thật nằm ở videos/<id>.<ext>.
const INDEX = "index/videos.json";

// Khi kho Blob bị chặn (vượt hạn mức) thì dùng danh sách dự phòng trong data/videos.json,
// video khi đó đọc từ public/videos.
export async function readVideos(): Promise<Video[]> {
  try {
    const { blobs } = await list({ prefix: INDEX, limit: 1 });
    const b = blobs.find((x) => x.pathname === INDEX);
    if (b) {
      const res = await fetch(`${b.url}?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) return res.json();
    }
  } catch {
    // kho bị chặn: rơi xuống danh sách dự phòng
  }
  return catalog as Video[];
}

export const writeVideos = (videos: Video[]) =>
  put(INDEX, JSON.stringify(videos), {
    access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 0,
  });

export const checkPassword = (pw: unknown) => !!process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD;

export const denied = () => NextResponse.json({ error: "Sai mật khẩu" }, { status: 401 });

// Đọc góp ý của một video (để kiểm tra trước khi duyệt)
export async function readComments(id: string): Promise<{ status?: string }[]> {
  const { blobs } = await list({ prefix: `comments/${id}.json`, limit: 1 });
  if (!blobs[0]) return [];
  const res = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: "no-store" });
  return res.ok ? res.json() : [];
}
