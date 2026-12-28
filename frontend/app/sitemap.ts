import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
 const base=(process.env.NEXT_PUBLIC_SITE_URL || "https://intellidocs-ai-nu.vercel.app").replace(/\/$/,"");
 return [{url:base+"/"},{url:base+"/privacy"}];
}
