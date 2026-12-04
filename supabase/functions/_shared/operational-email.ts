import { encode as base64Encode } from "https://deno.land/std@0.190.0/encoding/base64.ts";

export const APP_URL = Deno.env.get("APP_URL") || "https://aleph-order-tracker.lovable.app";
export const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c));
export const firstName = (value?: string | null) => (value || "there").trim().split(/\s+/)[0];
export const zaDate = (date = new Date()) => date.toLocaleDateString("en-ZA", { timeZone:"Africa/Johannesburg", weekday:"long", day:"numeric", month:"long", year:"numeric" });
export const shortDate = (value?: string | null) => value ? new Date(value).toLocaleDateString("en-ZA", { timeZone:"Africa/Johannesburg", day:"2-digit", month:"short" }) : "Not scheduled";

export async function sendOperationalEmail(domain:string,apiKey:string,to:string,subject:string,html:string,pdfBase64:string,pdfFilename:string){
  const form=new FormData();form.append("from",`Aleph Operations <mailgun@${domain}>`);form.append("to",to);form.append("subject",subject);form.append("html",html);
  const bytes=Uint8Array.from(atob(pdfBase64),c=>c.charCodeAt(0));form.append("attachment",new Blob([bytes],{type:"application/pdf"}),pdfFilename);
  const base=Deno.env.get("MAILGUN_BASE_URL")||"https://api.mailgun.net";const response=await fetch(`${base}/v3/${domain}/messages`,{method:"POST",headers:{Authorization:`Basic ${btoa(`api:${apiKey}`)}`},body:form});
  if(!response.ok)throw new Error(`Mailgun ${response.status}: ${await response.text()}`);return response.json();
}

export type EmailMetric={label:string;value:string|number;tone?:"cyan"|"magenta"|"violet"|"amber"};
export type EmailSection={title:string;subtitle?:string;accent?:string;html:string};
const tones={cyan:"#11b7c9",magenta:"#d82d87",violet:"#7155d9",amber:"#e69a18"};
export function metricGrid(metrics:EmailMetric[]){return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #dde2e5;border-bottom:1px solid #dde2e5"><tr>${metrics.map((m,index)=>`<td width="${Math.floor(100/metrics.length)}%" style="padding:16px 8px;vertical-align:top;text-align:left;${index?"border-left:1px solid #dde2e5;":""}"><div class="metric" style="font-size:25px;line-height:1;font-weight:750;color:${tones[m.tone||"cyan"]}">${esc(m.value)}</div><div style="margin-top:6px;font-size:9px;line-height:1.3;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#687078">${esc(m.label)}</div></td>`).join("")}</tr></table>`}
export function emailRow(title:string,detail:string,badge?:string,badgeColor="#087f8c"){return `<div style="padding:12px 0;border-bottom:1px solid #e5e8ea"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:top"><div style="font-size:14px;line-height:1.35;font-weight:700;color:#171b1e">${esc(title)}</div><div style="margin-top:3px;font-size:12px;line-height:1.5;color:#626a72">${esc(detail)}</div></td>${badge?`<td style="width:1%;padding-left:10px;vertical-align:top;white-space:nowrap"><span style="display:inline-block;color:${badgeColor};font-size:9px;font-weight:800;text-transform:uppercase">${esc(badge)}</span></td>`:""}</tr></table></div>`}
export function emptyRow(text:string){return `<div style="padding:14px 0;border-bottom:1px solid #e5e8ea;color:#687078;font-size:12px">✓ ${esc(text)}</div>`}

function emailHeader(eyebrow:string,title:string,subtitle=""){
 return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="height:4px;background:#11b7c9"></td></tr><tr><td class="pad" style="padding:26px 30px 22px;border-bottom:1px solid #dde2e5"><table role="presentation" width="100%"><tr><td><div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#087f8c">${esc(eyebrow)}</div><h1 class="hero-title" style="margin:9px 0 5px;font-size:28px;line-height:1.15;letter-spacing:-.025em;color:#171b1e">${esc(title)}</h1>${subtitle?`<p style="margin:0;color:#687078;font-size:12px">${esc(subtitle)}</p>`:""}</td><td align="right" style="vertical-align:top;width:44px"><div style="width:40px;height:40px;border:1px solid #11b7c9;color:#171b1e;text-align:center;font-size:23px;font-weight:900;line-height:40px">A</div></td></tr></table></td></tr></table>`;
}
function emailShell(intro:string,body:string){
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media(max-width:620px){.wrap{width:100%!important}.pad{padding-left:18px!important;padding-right:18px!important}.hero-title{font-size:24px!important}}</style></head><body style="margin:0;background:#f4f6f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#171b1e"><div style="display:none;max-height:0;overflow:hidden">${esc(intro)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f7"><tr><td align="center" style="padding:20px 8px"><table class="wrap" role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:100%;background:#fff;border:1px solid #dde2e5">${body}</table></td></tr></table></body></html>`;
}
function emailCta(label:string,url:string){return `<tr><td class="pad" style="padding:4px 30px 28px"><a href="${esc(url)}" style="display:inline-block;background:#171b1e;color:#fff;text-decoration:none;padding:13px 20px;font-size:12px;font-weight:750">${esc(label)} →</a></td></tr>`}
function emailFooter(note:string){return `<tr><td class="pad" style="border-top:1px solid #dde2e5;background:#fafbfb;padding:16px 30px"><p style="margin:0;color:#788087;font-size:10px;line-height:1.5">${esc(note)}<br>Aleph Engineering and Supplies · <a href="${APP_URL}/settings" style="color:#087f8c">Email preferences</a></p></td></tr>`}

export function operationalEmail(args:{eyebrow:string;title:string;date:string;greeting:string;intro:string;metrics:EmailMetric[];sections:EmailSection[];ctaLabel:string;ctaPath:string;footerNote:string}){
 const body=`${emailHeader(args.eyebrow,args.title,args.date)}<tr><td class="pad" style="padding:22px 30px 0"><p style="margin:0;font-size:16px;font-weight:750">${esc(args.greeting)}</p><p style="margin:7px 0 0;font-size:13px;line-height:1.6;color:#59626a">${esc(args.intro)}</p></td></tr><tr><td class="pad" style="padding:20px 30px">${metricGrid(args.metrics)}</td></tr>${args.sections.map(section=>`<tr><td class="pad" style="padding:0 30px 22px"><div style="margin-bottom:7px"><div style="font-size:14px;font-weight:800;color:#171b1e">${esc(section.title)}</div>${section.subtitle?`<div style="margin-top:2px;font-size:10px;color:#788087">${esc(section.subtitle)}</div>`:""}</div>${section.html}</td></tr>`).join("")}${emailCta(args.ctaLabel,APP_URL+args.ctaPath)}${emailFooter(args.footerNote)}`;
 return emailShell(args.intro,body);
}

export function simpleOperationalEmail(args:{eyebrow:string;title:string;subtitle?:string;greeting:string;intro:string;details?:[string,unknown][];contentHtml?:string;ctaLabel:string;ctaUrl:string;footerNote:string}){
 const details=(args.details||[]).length?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #dde2e5">${(args.details||[]).map(([label,value])=>`<tr><td style="padding:10px 0;border-bottom:1px solid #e5e8ea;color:#687078;font-size:12px">${esc(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e5e8ea;text-align:right;color:#171b1e;font-size:12px;font-weight:700">${esc(value)}</td></tr>`).join("")}</table>`:"";
 const body=`${emailHeader(args.eyebrow,args.title,args.subtitle)}<tr><td class="pad" style="padding:24px 30px 26px"><p style="margin:0;font-size:16px;font-weight:750">${esc(args.greeting)}</p><p style="margin:8px 0 0;font-size:13px;line-height:1.65;color:#59626a">${esc(args.intro)}</p>${details}${args.contentHtml||""}</td></tr>${emailCta(args.ctaLabel,args.ctaUrl)}${emailFooter(args.footerNote)}`;
 return emailShell(args.intro,body);
}

// Small standards-compliant text PDF for the printable attachment. It builds
// the xref table dynamically so long reports remain readable by PDF clients.
export function buildTextPdf(title:string,lines:string[]){
  const clean=(value:string)=>value.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)").replace(/[^\x20-\x7E]/g,"");
  const visible=[title,"",...lines].slice(0,55);let stream="BT\n/F1 9 Tf\n";let y=755;for(const line of visible){stream+=`1 0 0 1 36 ${y} Tm\n(${clean(line)}) Tj\n`;y-=13;}stream+="ET";
  const objects=["<</Type/Catalog/Pages 2 0 R>>","<</Type/Pages/Kids[3 0 R]/Count 1>>","<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",`<</Length ${new TextEncoder().encode(stream).length}>>\nstream\n${stream}\nendstream`,"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  let pdf="%PDF-1.4\n";const offsets=[0];objects.forEach((obj,index)=>{offsets.push(new TextEncoder().encode(pdf).length);pdf+=`${index+1} 0 obj\n${obj}\nendobj\n`;});const xref=new TextEncoder().encode(pdf).length;pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(let i=1;i<offsets.length;i++)pdf+=`${String(offsets[i]).padStart(10,"0")} 00000 n \n`;pdf+=`trailer<</Size ${objects.length+1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return base64Encode(new TextEncoder().encode(pdf).buffer as ArrayBuffer);
}
