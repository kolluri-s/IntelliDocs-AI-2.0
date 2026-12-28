import Link from "next/link";
import Brand from "./Brand";
export default function SiteFrame({children}: {children: React.ReactNode}) {
 return <><header className="site-header"><div className="site-wrap nav"><Brand/><nav aria-label="Main navigation"><Link href="/#how-it-works">How it works</Link><Link href="/privacy">Privacy</Link><Link href="/workspace" className="primary small">Open workspace</Link></nav></div></header>{children}<footer className="site-footer"><div className="site-wrap footer-inner"><Brand/><p>Read less. Understand more.</p><nav aria-label="Footer"><Link href="/privacy">Privacy</Link><Link href="/feedback">Feedback</Link><a href="https://github.com/kolluri-s/IntelliDocs-AI-2.0" target="_blank" rel="noopener noreferrer">GitHub</a></nav></div></footer></>;
}
