import type { Metadata } from "next";
export const metadata: Metadata = { title:"PDF workspace",robots:{index:false,follow:true},alternates:{canonical:"/workspace"} };
export default function WorkspaceLayout({children}:{children:React.ReactNode}){return children;}
