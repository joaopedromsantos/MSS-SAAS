import { Navbar } from "@/components/navbar";
import { Suspense } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen flex flex-col">
      <Suspense fallback={<div className="h-16" />}>
        <Navbar />
      </Suspense>
      <div className="flex-1 w-full flex flex-col">{children}</div>
    </main>
  );
}
