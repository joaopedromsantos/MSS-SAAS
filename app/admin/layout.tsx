import { Suspense } from "react";
import { Navbar } from "@/components/navbar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen flex flex-col bg-background text-foreground">
      <Suspense fallback={<div className="h-16" />}>
        <Navbar />
      </Suspense>
      <div className="flex-1 w-full flex flex-col">{children}</div>
    </main>
  );
}
