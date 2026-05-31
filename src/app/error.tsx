"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="max-w-md rounded-lg border bg-white p-6 text-center">
        <h1 className="text-xl font-black">App refreshed into an error state</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The page recovered from a local development error. Reload the experience from here.
        </p>
        <Button className="mt-5" onClick={reset}>
          Reload App
        </Button>
      </div>
    </main>
  );
}
