import Link from "next/link";
import type { Video } from "@/lib/videos";
import { categoryBySlug } from "@/lib/categories";
import CommentBadge from "./CommentBadge";

export default function VideoCard({ v }: { v: Video }) {
  const cat = categoryBySlug(v.category);
  return (
    <Link href={`/v/${v.id}`} className="card">
      <div className="thumb">
        <div className="thumb-ph" style={{ background: cat ? `linear-gradient(135deg, ${cat.color}, #0f172a)` : "#334155" }} aria-hidden="true">
          <span>{cat?.icon ?? "🎬"}</span>
        </div>
        <span className="play">▶</span>
        <CommentBadge id={v.id} />
        {v.approved && <span className="approved-tag card-approved">✓ Đã duyệt</span>}
      </div>
      <div className="info">
        {cat && <span className="tag" style={{ background: cat.color }}>{cat.name}</span>}
        <b>{v.title}</b>
        <div className="muted">{(v.size / 1048576).toFixed(1)} MB</div>
      </div>
    </Link>
  );
}
