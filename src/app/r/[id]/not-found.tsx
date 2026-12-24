import Link from "next/link";
import { Link2Off } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted"><Link2Off className="h-6 w-6" /></span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">This report is not available</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">The link may be incomplete, or its owner has stopped sharing it. Ask them for a new link.</p>
        <Link href="/" className="mt-6 inline-block text-sm font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400">What is Visora?</Link>
      </div>
    </main>
  );
}
