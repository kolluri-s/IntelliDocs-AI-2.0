import Link from "next/link";
import { ArrowRight, BookOpen, FileText, MessageCircle, Search, GraduationCap, BriefcaseBusiness, CheckCircle2, UploadCloud, Sparkles } from "lucide-react";
import SiteFrame from "@/components/SiteFrame";
const cases = [
 { icon: GraduationCap, title: "Study smarter", description:"Find definitions and key points in lecture notes, study guides and textbooks." },
 { icon: BriefcaseBusiness, title: "Prepare for opportunities", description:"Read public job notices, compare eligibility requirements and find important deadlines." },
 { icon: Search, title: "Explore research", description:"Understand methods, conclusions and evidence in research papers and reports." },
];
export default function Home() {
 return <SiteFrame><main>
  <section className="hero site-wrap">
   <div className="hero-copy"><p className="eyebrow"><span/> YOUR AI PDF ASSISTANT</p><h1>Less searching.<br/>More <em>understanding.</em></h1><p className="hero-description">Turn long PDFs into clear answers. Ask questions across your documents and see the exact pages behind each response.</p><div className="cta-row"><Link className="primary" href="/workspace">Chat with your PDFs <ArrowRight size={20}/></Link><Link className="secondary" href="/workspace?sample=1">Try a sample <FileText size={18}/></Link></div><p className="hero-note"><CheckCircle2 size={16}/> No account or access code needed · Usage limits apply</p></div>
   <div className="preview" aria-label="Illustrative document chat example">
     <div className="preview-header"><div className="preview-icon"><BookOpen size={20}/></div><strong>Document workspace</strong><span className="preview-online">Example</span></div>
     <div className="preview-body"><div className="preview-file"><FileText size={22}/><div><strong>Project Cedar.pdf</strong><small>2 pages · Ready to read</small></div><CheckCircle2 size={17}/></div><div className="preview-question">How many documents did Project Cedar process?</div><div className="preview-answer"><Sparkles size={18}/><div><strong>IntelliDocs AI</strong><p>Project Cedar processed 320 documents. [S1]</p><div className="preview-cite"><FileText size={16}/> Project Cedar.pdf <span>Page 2</span></div><small>Illustrative answer from the sample document.</small></div></div></div>
   </div>
  </section>
  <section className="benefit-bar"><div className="site-wrap benefits"><span><UploadCloud size={21}/> Multiple PDFs</span><span><MessageCircle size={21}/> Natural-language questions</span><span><BookOpen size={21}/> Page-level sources</span></div></section>
  <section id="how-it-works" className="site-wrap section"><div className="section-intro"><h2>From PDF to answer in three steps.</h2><p>No complicated setup. Bring a text-based PDF or get started with our sample.</p></div><div className="feature-grid">{[{icon:UploadCloud,title:"Add documents",description:"Choose PDFs from your device, including on mobile."},{icon:MessageCircle,title:"Ask a question",description:"Request a summary, compare documents or find a specific detail."},{icon:BookOpen,title:"Check the evidence",description:"Expand citations to see the document name, page and supporting excerpt."}].map(({icon:Icon,title,description})=><article key={title} className="feature-card"><div className="feature-icon"><Icon size={23}/></div><h3>{title}</h3><p>{description}</p></article>)}</div></section>
  <section className="use-section"><div className="site-wrap section"><div className="section-intro"><h2>Built for curious people.</h2><p>Spend your time learning, not scrolling through pages.</p></div><div className="feature-grid">{cases.map(({icon:Icon,title,description})=><article key={title} className="feature-card"><div className="feature-icon"><Icon size={23}/></div><h3>{title}</h3><p>{description}</p></article>)}</div></div></section>
  <section className="site-wrap section faq"><div className="section-intro"><h2>Good to know.</h2></div><div>{[
    ["Is IntelliDocs AI free?","The public demo is accessible without an account or code. File, question and server limits apply; it may be temporarily unavailable when shared hosting or AI quotas are exhausted."],
    ["Can I upload scanned PDFs?","Use PDFs with selectable text. For scanned pages, run OCR in a trusted tool before uploading."],
    ["Are my documents private?","Sessions are separated, and extracted content is stored temporarily in server memory. Depending on configuration, document text and questions are sent to Google Gemini. Do not upload confidential or sensitive documents."],
    ["Are answers always correct?","No. AI can misunderstand or miss details, including in summaries. Always verify against the cited pages."],
    ["Does it work on a phone?","The workspace supports native PDF selection and responsive layouts. Use Chrome, Safari or another modern browser."]
  ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
  <section className="site-wrap final-cta"><div><h2>Meet your documents in a new way.</h2><p>Start with a sample or bring your own non-confidential PDF.</p></div><Link className="primary" href="/workspace">Open IntelliDocs <ArrowRight size={20}/></Link></section>
 </main></SiteFrame>;
}
