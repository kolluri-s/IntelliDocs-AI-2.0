import type { Metadata } from "next";
import Analytics from "@/components/Analytics";
import "./globals.css";
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://intellidocs-ai-nu.vercel.app";
export const metadata: Metadata = {
 metadataBase: new URL(site),
 verification:{google:process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined},
 title: {default:"IntelliDocs AI – Chat with your PDFs",template:"%s | IntelliDocs AI"},
 description:"Upload PDFs, ask questions and find page-level sources with IntelliDocs AI, a free-to-try document assistant.",
 alternates:{canonical:"/"},
 openGraph:{type:"website",siteName:"IntelliDocs AI",title:"Chat with your PDFs | IntelliDocs AI",description:"Less searching. More understanding. Ask questions and check the cited pages.",images:[{url:"/social.png",width:1200,height:630,alt:"IntelliDocs AI — Less searching. More understanding."}]},
 twitter:{card:"summary_large_image",title:"IntelliDocs AI – Chat with your PDFs",description:"Ask questions across your PDFs with page-level sources.",images:["/social.png"]},
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
 return <html lang="en"><body>{children}<Analytics/></body></html>;
}
