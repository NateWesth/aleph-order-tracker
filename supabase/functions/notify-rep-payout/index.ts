import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { firstName, simpleOperationalEmail } from "../_shared/operational-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Event = "locked" | "approved" | "paid";

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n || 0);

async function sendMailgun(domain: string, apiKey: string, to: string, subject: string, html: string) {
  const form = new FormData();
  form.append("from", `Aleph Commissions <mailgun@${domain}>`);
  form.append("to", to);
  form.append("subject", subject);
  form.append("html", html);
  const baseUrl = Deno.env.get("MAILGUN_BASE_URL") || "https://api.mailgun.net";
  const resp = await fetch(`${baseUrl}/v3/${domain}/messages`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`api:${apiKey}`)}` },
    body: form,
  });
  if (!resp.ok) throw new Error(`Mailgun ${resp.status}: ${await resp.text()}`);
  return await resp.json();
}

function buildHtml(repName: string, event: Event, batch: any, portalUrl: string) {
  const periodLabel = new Date(batch.period_month + "T00:00:00Z").toLocaleDateString("en-ZA", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
  const headline: Record<Event, string> = {
    locked: `${periodLabel} commission locked`,
    approved: `${periodLabel} payout approved`,
    paid: `${periodLabel} payout paid`,
  };
  const intro: Record<Event, string> = {
    locked: "Your invoices for this period have been finalised. The committed amounts are now visible in your rep portal.",
    approved: "Your payout has been approved by admin and is queued for payment.",
    paid: "Your payout has been processed. Please check your account and review the saved statement.",
  };
  return simpleOperationalEmail({
    eyebrow: "Aleph commissions",
    title: headline[event],
    greeting: `Hi ${firstName(repName)},`,
    intro: intro[event],
    details: [
      ["Period", periodLabel],
      ["Invoices", batch.invoice_count],
      ["Gross commission", formatCurrency(Number(batch.gross_commission))],
      ["Adjustments", formatCurrency(Number(batch.adjustments_total))],
      ["Net payout", formatCurrency(Number(batch.net_payout))],
      ...(batch.paid_reference ? [["Payment reference", batch.paid_reference] as [string, unknown]] : []),
    ],
    ctaLabel: "Open my statement",
    ctaUrl: portalUrl,
    footerNote: "If anything looks off, reply to this email or raise a dispute from your statement page.",
  });
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { batch_id, event } = await req.json() as { batch_id: string; event: Event };
    if (!batch_id || !event) {
      return new Response(JSON.stringify({ error: "batch_id and event required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const mailgunApiKey = Deno.env.get("MAILGUN_API_KEY");
    const mailgunDomain = Deno.env.get("MAILGUN_DOMAIN");
    if (!mailgunApiKey || !mailgunDomain) {
      return new Response(JSON.stringify({ error: "Mailgun not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: batch, error: batchErr } = await admin
      .from("commission_payout_batches").select("*").eq("id", batch_id).maybeSingle();
    if (batchErr || !batch) throw new Error(batchErr?.message || "Batch not found");

    const { data: rep, error: repErr } = await admin
      .from("reps").select("name,email").eq("id", batch.rep_id).maybeSingle();
    if (repErr || !rep?.email) {
      return new Response(JSON.stringify({ skipped: true, reason: "no rep email" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const portalUrl = "https://app.alepheng.co.za/my-commissions";
    const html = buildHtml(rep.name || "there", event, batch, portalUrl);
    const periodLabel = new Date(batch.period_month + "T00:00:00Z").toLocaleDateString("en-ZA", {
      month: "long", year: "numeric", timeZone: "UTC",
    });
    const subjects: Record<Event, string> = {
      locked: `Commission locked — ${periodLabel}`,
      approved: `Payout approved — ${periodLabel}`,
      paid: `Payout paid — ${periodLabel}`,
    };

    await sendMailgun(mailgunDomain, mailgunApiKey, rep.email, subjects[event], html);

    return new Response(JSON.stringify({ ok: true, sent_to: rep.email, event }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("notify-rep-payout error:", err);
    return new Response(JSON.stringify({ error: err?.message || "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
