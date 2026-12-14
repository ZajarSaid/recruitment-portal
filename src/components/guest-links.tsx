"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function GuestLinks({ navLinkClass }: { navLinkClass: string }) {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  return (
    <>
      <Link href="/login" className={navLinkClass}>
        Log in
      </Link>
      <Link
        href="/register"
        className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-3 font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-400 dark:text-indigo-950 dark:hover:bg-indigo-300"
      >
        Register
      </Link>
    </>
  );
}
