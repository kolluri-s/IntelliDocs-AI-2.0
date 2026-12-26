import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "IntelliDocs AI | Document workspace",
  description: "Ask questions about your PDFs with source-grounded answers and page citations."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
