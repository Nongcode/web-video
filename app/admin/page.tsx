"use client";
import { useEffect, useRef, useState } from "react";
import { categories } from "@/lib/categories";
import { slugify, type Video } from "@/lib/videos";

const api = (path: string, method: string, body: object) =>
  fetch(path, { method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });

// Lấy URL ký sẵn từ server rồi tải thẳng file lên R2, trả về URL công khai của file
async function uploadFile(pw: string, id: string, f: File, onProgress: (pct: number) => void): Promise<string> {
  const contentType = f.type || "video/mp4";
  const ext = f.name.split(".").pop() ?? "mp4";
  const res = await api("/api/upload", "POST", { password: pw, id, ext, contentType });
  if (!res.ok) throw new Error((await res.json()).error);
  const { uploadUrl, url } = await res.json();
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Tải lên thất bại (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Lỗi mạng khi tải lên"));
    xhr.send(f);
  });
  return url;
}

export default function Admin() {
  const [pw, setPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [videos, setVideos] = useState<Video[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(categories[0].slug);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => fetch("/api/videos", { cache: "no-store" }).then((r) => r.json()).then(setVideos);

  async function login(p: string) {
    const res = await api("/api/auth", "POST", { password: p });
    if (res.ok) {
      sessionStorage.setItem("pw", p);
      setPw(p);
      setAuthed(true);
      load();
    } else {
      sessionStorage.removeItem("pw");
      setErr("Sai mật khẩu.");
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("pw");
    if (saved) login(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add() {
    if (!file || !title.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const id = `${slugify(title)}-${Date.now().toString(36)}`;
      setMsg("Đang tải lên…");
      const url = await uploadFile(pw, id, file, (p) => setMsg(`Đang tải lên: ${p.toFixed(0)}%`));
      setMsg("Đang lưu thông tin…");
      const res = await api("/api/videos", "POST", { password: pw, id, title, category, url, size: file.size });
      if (!res.ok) throw new Error((await res.json()).error);
      setMsg("Đã thêm video.");
      setFile(null);
      setTitle("");
      load();
    } catch (e) {
      setMsg("");
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  async function remove(v: Video) {
    if (!confirm(`Xoá "${v.title}" cùng toàn bộ góp ý?`)) return;
    const res = await api("/api/videos", "DELETE", { password: pw, id: v.id });
    if (res.ok) load(); else setErr((await res.json()).error);
  }

  async function replace(v: Video, f: File) {
    if (!confirm(`Thay file video "${v.title}"? Góp ý giữ nguyên, trạng thái duyệt sẽ được đặt lại.`)) return;
    setErr("");
    setMsg(`Đang thay "${v.title}"…`);
    try {
      const url = await uploadFile(pw, v.id, f, (p) => setMsg(`Đang tải lên: ${p.toFixed(0)}%`));
      const res = await api("/api/videos", "PATCH", { password: pw, id: v.id, url, size: f.size });
      if (!res.ok) throw new Error((await res.json()).error);
      setMsg("Đã thay video.");
      load();
    } catch (e) {
      setMsg("");
      setErr((e as Error).message);
    }
  }

  if (!authed) {
    return (
      <div className="panel" style={{ maxWidth: 420 }}>
        <h2>Quản trị</h2>
        <div className="row">
          <input type="password" placeholder="Mật khẩu quản trị" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login(pw)} style={{ flex: 1 }} />
          <button onClick={() => login(pw)}>Vào</button>
        </div>
        {err && <p className="err">{err}</p>}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Thêm video</h2>
        <div className="row"><input placeholder="Tiêu đề video" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flex: 1 }} /></div>
        <div className="row">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <input key={file ? file.name : "none"} type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <div className="row">
          <button onClick={add} disabled={busy || !file || !title.trim()}>Tải lên</button>
          {msg && <span>{msg}</span>}
        </div>
        {err && <p className="err">{err}</p>}
      </div>

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Video hiện có ({videos.length})</h2>
        {videos.map((v) => (
          <VideoRow key={v.id} v={v} onSave={async (title, category) => {
            const res = await api("/api/videos", "PATCH", { password: pw, id: v.id, title, category });
            if (res.ok) load(); else setErr((await res.json()).error);
          }} onDelete={() => remove(v)} onReplace={(f) => replace(v, f)} />
        ))}
      </div>
    </div>
  );
}

function VideoRow({ v, onSave, onDelete, onReplace }: { v: Video; onSave: (t: string, c: string) => void; onDelete: () => void; onReplace: (f: File) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [t, setT] = useState(v.title);
  const [c, setC] = useState(v.category);
  const dirty = t !== v.title || c !== v.category;
  return (
    <div className="row" style={{ borderTop: "1px solid #eee", paddingTop: 8 }}>
      <input value={t} onChange={(e) => setT(e.target.value)} style={{ flex: 2 }} />
      <select value={c} onChange={(e) => setC(e.target.value)}>
        {categories.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
      </select>
      <button disabled={!dirty || !t.trim()} onClick={() => onSave(t, c)}>Lưu</button>
      <button className="ghost" onClick={() => fileRef.current?.click()}>Thay video</button>
      <input ref={fileRef} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onReplace(f); e.target.value = ""; }} />
      <button className="ghost" onClick={onDelete}>Xoá</button>
    </div>
  );
}
