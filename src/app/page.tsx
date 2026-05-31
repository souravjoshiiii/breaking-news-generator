import Link from "next/link";
import { Newspaper, Settings } from "lucide-react";
import { GeneratorForm } from "@/components/generator-form";

export default function HomePage() {
  return (
    <main className="min-h-screen" data-build-fix="local-fallback-ready">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-md bg-news-red text-white">
              <Newspaper className="size-5" />
            </div>
            <div>
              <p className="text-lg font-black">SKS News 24x7</p>
              <p className="text-sm text-muted-foreground">Breaking News Generator</p>
            </div>
          </div>
          <Link href="/admin" className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm font-semibold hover:bg-muted">
            <Settings className="size-4" />
            Dashboard
          </Link>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 py-8">
        <GeneratorForm />
      </section>
    </main>
  );
}
