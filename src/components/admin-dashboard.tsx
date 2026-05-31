"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCcw, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Post = {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  outputType: "POSTER" | "VIDEO";
  newsDate: string;
  headline: string | null;
  summary: string | null;
  posterPngUrl: string | null;
  posterJpgUrl: string | null;
  outputMp4Url: string | null;
  error: string | null;
  createdAt: string;
};

export function AdminDashboard() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (type) params.set("type", type);
    return params.toString();
  }, [search, type]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const response = await fetch(`/api/history${query ? `?${query}` : ""}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Unable to load history.");
      setPosts([]);
      setLoading(false);
      return;
    }
    setPosts(payload);
    setLoading(false);
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function remove(id: string) {
    await fetch(`/api/history/${id}`, { method: "DELETE" });
    setPosts((current) => current.filter((post) => post.id !== id));
  }

  async function regenerate(id: string) {
    const response = await fetch(`/api/history/${id}/regenerate`, { method: "POST" });
    const updated = await response.json();
    setPosts((current) => current.map((post) => (post.id === id ? updated : post)));
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-8">
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_180px]">
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search headline or content" className="pl-9" />
        </div>
        <select value={type} onChange={(event) => setType(event.target.value)} className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">All outputs</option>
          <option value="POSTER">Posters</option>
          <option value="VIDEO">Videos</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="grid grid-cols-[1fr_120px_160px_220px] border-b bg-muted px-4 py-3 text-sm font-black">
          <span>Post</span>
          <span>Status</span>
          <span>Type</span>
          <span className="text-right">Actions</span>
        </div>
        {error ? <p className="border-b bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p> : null}
        {loading ? <p className="p-4 text-sm text-muted-foreground">Loading history...</p> : null}
        {!loading && posts.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No posts found.</p> : null}
        {posts.map((post) => (
          <div key={post.id} className="grid grid-cols-[1fr_120px_160px_220px] items-center gap-3 border-b px-4 py-4 last:border-b-0">
            <div className="min-w-0">
              <p className="truncate font-black">{post.headline || "Untitled generation"}</p>
              <p className="truncate text-sm text-muted-foreground">{post.summary || post.error || new Date(post.createdAt).toLocaleString()}</p>
            </div>
            <span className="text-sm font-semibold">{post.status}</span>
            <span className="text-sm font-semibold">{post.outputType}</span>
            <div className="flex justify-end gap-2">
              {post.posterPngUrl || post.outputMp4Url ? (
                <Button asChild variant="outline" size="icon" title="Download">
                  <a href={post.posterPngUrl || post.outputMp4Url || ""} download>
                    <Download className="size-4" />
                  </a>
                </Button>
              ) : null}
              {post.outputType === "POSTER" ? (
                <Button variant="outline" size="icon" title="Regenerate" onClick={() => void regenerate(post.id)}>
                  <RefreshCcw className="size-4" />
                </Button>
              ) : null}
              <Button variant="destructive" size="icon" title="Delete" onClick={() => void remove(post.id)}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
