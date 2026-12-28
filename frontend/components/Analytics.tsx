"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics";
export default function Analytics() {
 const path = usePathname();
 useEffect(()=>{track("page_view");},[path]);
 return null;
}
