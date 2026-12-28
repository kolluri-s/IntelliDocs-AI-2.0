import Link from "next/link";
import Image from "next/image";
export default function Brand() {
  return <Link href="/" className="brand"><Image src="/logo.svg" alt="" width={38} height={38}/><span>IntelliDocs<span className="brand-ai"> AI</span></span></Link>;
}
