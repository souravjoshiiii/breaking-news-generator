import { Newspaper } from "lucide-react";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-lg border bg-white p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-md bg-news-red text-white">
            <Newspaper className="size-5" />
          </div>
          <div>
            <h1 className="font-black">Admin Login</h1>
            <p className="text-sm text-muted-foreground">Credentials provider is configured in NextAuth.</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
