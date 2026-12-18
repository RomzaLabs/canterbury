import { Suspense } from "react";
import { AdminScreen } from "@/components/admin/admin-screen";

/**
 * The admin page. Everything on it depends on who is asking, so all of it
 * streams in behind <Suspense>, and only the header and footer are in the
 * prerendered shell. The empty <main> holds the footer at the bottom until
 * the screen arrives.
 */
export default function AdminPage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <AdminScreen />
    </Suspense>
  );
}
