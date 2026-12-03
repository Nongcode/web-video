import { neon } from "@neondatabase/serverless";
import type { Comment, Video } from "./videos";

// Danh sách video, góp ý và trạng thái duyệt lưu trong Postgres (Neon). Biến DATABASE_URL do Vercel tự thêm khi kết nối Neon.
let client: ReturnType<typeof neon> | undefined;
const sql = () => {
  if (!process.env.DATABASE_URL) throw new Error("Thiếu DATABASE_URL");
  return (client ??= neon(process.env.DATABASE_URL));
};

// Tạo bảng một lần cho mỗi tiến trình server (IF NOT EXISTS nên chạy lại vô hại)
let schema: Promise<void> | undefined;
const ready = () =>
  (schema ??= (async () => {
    const q = sql();
    await q`CREATE TABLE IF NOT EXISTS videos (
      seq bigint GENERATED ALWAYS AS IDENTITY,
      id text PRIMARY KEY,
      title text NOT NULL,
      category text NOT NULL,
      url text NOT NULL,
      size bigint NOT NULL DEFAULT 0,
      uploaded_at timestamptz NOT NULL DEFAULT now(),
      approved boolean NOT NULL DEFAULT false
    )`;
    await q`CREATE TABLE IF NOT EXISTS comments (
      id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
      video_id text NOT NULL,
      author text NOT NULL,
      text text NOT NULL,
      time_sec double precision NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    await q`CREATE INDEX IF NOT EXISTS comments_video_idx ON comments (video_id)`;
  })().catch((e) => {
    schema = undefined;
    throw e;
  }));

// ---------- Video ----------

type VideoRow = { id: string; title: string; category: string; url: string; size: string | number; uploaded_at: string | Date; approved: boolean };

const toVideo = (r: VideoRow): Video => ({
  id: r.id,
  title: r.title,
  category: r.category,
  url: r.url,
  size: Number(r.size),
  uploadedAt: new Date(r.uploaded_at).toISOString(),
  approved: r.approved,
});

// Video mới nhất đứng đầu
export async function listVideos(): Promise<Video[]> {
  await ready();
  const rows = (await sql()`SELECT id, title, category, url, size, uploaded_at, approved FROM videos ORDER BY seq DESC`) as VideoRow[];
  return rows.map(toVideo);
}

export async function addVideo(v: Video) {
  await ready();
  await sql()`INSERT INTO videos (id, title, category, url, size, uploaded_at, approved)
    VALUES (${v.id}, ${v.title}, ${v.category}, ${v.url}, ${v.size}, ${v.uploadedAt}, false)`;
}

// Chỉ cập nhật các trường được truyền vào
export async function updateVideo(id: string, p: { title?: string; category?: string; url?: string; size?: number; approved?: boolean }) {
  await ready();
  await sql()`UPDATE videos SET
    title = COALESCE(${p.title ?? null}, title),
    category = COALESCE(${p.category ?? null}, category),
    url = COALESCE(${p.url ?? null}, url),
    size = COALESCE(${p.size ?? null}, size),
    approved = COALESCE(${p.approved ?? null}, approved)
    WHERE id = ${id}`;
}

export async function deleteVideo(id: string) {
  await ready();
  await sql()`DELETE FROM comments WHERE video_id = ${id}`;
  await sql()`DELETE FROM videos WHERE id = ${id}`;
}

// ---------- Góp ý ----------

type CommentRow = { id: string; author: string; text: string; time_sec: number; status: "open" | "done"; created_at: string | Date };

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  author: r.author,
  text: r.text,
  time: r.time_sec,
  createdAt: new Date(r.created_at).toISOString(),
  status: r.status,
});

export async function listComments(videoId: string): Promise<Comment[]> {
  await ready();
  const rows = (await sql()`SELECT id, author, text, time_sec, status, created_at FROM comments
    WHERE video_id = ${videoId} ORDER BY created_at`) as CommentRow[];
  return rows.map(toComment);
}

export async function addComment(videoId: string, author: string, text: string, time: number): Promise<Comment> {
  await ready();
  const [row] = (await sql()`INSERT INTO comments (video_id, author, text, time_sec)
    VALUES (${videoId}, ${author}, ${text}, ${time})
    RETURNING id, author, text, time_sec, status, created_at`) as CommentRow[];
  return toComment(row);
}

export async function setCommentStatus(videoId: string, commentId: string, status: "open" | "done") {
  await ready();
  await sql()`UPDATE comments SET status = ${status} WHERE video_id = ${videoId} AND id = ${commentId}`;
}

export async function deleteComment(videoId: string, commentId: string) {
  await ready();
  await sql()`DELETE FROM comments WHERE video_id = ${videoId} AND id = ${commentId}`;
}

export async function openCommentCount(videoId: string): Promise<number> {
  await ready();
  const [row] = (await sql()`SELECT count(*)::int AS n FROM comments WHERE video_id = ${videoId} AND status = 'open'`) as { n: number }[];
  return row.n;
}

// Số góp ý chưa xong / đã xong theo từng video, để hiện nhãn trên thẻ
export async function commentSummary(): Promise<Record<string, { open: number; done: number }>> {
  await ready();
  const rows = (await sql()`SELECT video_id,
      count(*) FILTER (WHERE status = 'open')::int AS open,
      count(*) FILTER (WHERE status = 'done')::int AS done
    FROM comments GROUP BY video_id`) as { video_id: string; open: number; done: number }[];
  return Object.fromEntries(rows.map((r) => [r.video_id, { open: r.open, done: r.done }]));
}
