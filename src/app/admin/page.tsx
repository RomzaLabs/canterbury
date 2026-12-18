import { Suspense } from "react";
import { AdminScreen } from "@/components/admin/admin-screen";

/**
 * The admin page. Everything on it depends on who is asking, so all of it
 * streams in behind <Suspense>, and only the header and footer are in the
 * prerendered shell. The empty <main> holds the footer at the bottom until
 * the screen arrives.
 *
 * The query string holds what the last admin action left to say. It is only
 * known at request time, so it is handed on unread and awaited inside the
 * boundary.
 */
export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <AdminScreen searchParams={searchParams} />
    </Suspense>
  );
}
