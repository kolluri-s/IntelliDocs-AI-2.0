"use client";
import { useState } from "react";
import SiteFrame from "@/components/SiteFrame";
export default function Feedback(){
 const [kind,setKind]=useState("Suggestion"); const [message,setMessage]=useState("");
 const [review,setReview]=useState(false);
 const url="https://github.com/kolluri-s/IntelliDocs-AI-2.0/issues/new?"+new URLSearchParams({title:kind+": IntelliDocs AI",body:message.trim()});
 return <SiteFrame><main className="site-wrap content-page"><h1>Help improve IntelliDocs AI.</h1><p>Tell us what worked, what didn’t, or what you’d like to see next. This form prepares a public GitHub issue; GitHub may require you to sign in.</p><form onSubmit={e=>{e.preventDefault();setReview(true);}}><label htmlFor="kind">Feedback type</label><select id="kind" value={kind} onChange={e=>{setKind(e.target.value);setReview(false);}}><option>Suggestion</option><option>Bug report</option><option>General feedback</option></select><label htmlFor="message">Your feedback</label><textarea id="message" rows={5} required maxLength={800} value={message} onChange={e=>{setMessage(e.target.value);setReview(false);}} placeholder="Describe your experience without personal details or document contents."/><p>{message.length}/800 characters</p><button className="primary" disabled={!message.trim()} type="submit">Review feedback</button></form>{review&&<section className="mt-6 rounded-xl border border-[#b9cfc0] bg-white p-5"><h2>Review before posting</h2><p className="whitespace-pre-wrap break-words">{message}</p><p>This will open GitHub with your text prefilled. Do not submit sensitive information. Nothing is posted automatically.</p><a className="primary" href={url} target="_blank" rel="noopener noreferrer">Open GitHub issue draft</a></section>}</main></SiteFrame>;
}
