import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { AdminDashboard } from "@/components/admin-dashboard";

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <main className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div>
            <h1 className="text-xl font-black">Generated Posts History</h1>
            <p className="text-sm text-muted-foreground">Search, download, delete, and regenerate outputs.</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm font-semibold hover:bg-muted">
            <ArrowLeft className="size-4" />
            Generator
          </Link>
        </div>
      </header>
      <AdminDashboard />
    </main>
  );
}
