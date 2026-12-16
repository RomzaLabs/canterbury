import type { Metadata } from "next";
import { EvaShell } from "@/components/evangelion/shell";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { ORG_NAME } from "@/core";
import "./globals.css";

export const metadata: Metadata = {
  title: ORG_NAME,
  description: "A worker-owned Star Citizen hauling co-op.",
};

// Every page sits between the same header and footer.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <EvaShell theme="original">
          <Header />
          {children}
          <Footer />
        </EvaShell>
      </body>
    </html>
  );
}
