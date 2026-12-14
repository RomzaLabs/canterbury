import type { Metadata } from "next";
import { EvaShell } from "@/components/evangelion/shell";
import { ORG_NAME } from "@/core";
import "./globals.css";

export const metadata: Metadata = {
  title: ORG_NAME,
  description: "A worker-owned Star Citizen hauling co-op.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <EvaShell theme="original">{children}</EvaShell>
      </body>
    </html>
  );
}
