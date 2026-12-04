import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { firstName, simpleOperationalEmail } from "../_shared/operational-email.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface NewUserNotification {
  user_id: string;
  email: string;
  full_name?: string;
  company_code?: string;
  phone?: string;
  position?: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("notify-admin-new-user function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - Bearer token required" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Use service role for admin operations
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Dynamically fetch all admin users instead of hardcoding
    const { data: adminRoles, error: adminRolesError } = await supabaseClient
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (adminRolesError || !adminRoles || adminRoles.length === 0) {
      console.error("Failed to fetch admin users:", adminRolesError);
      return new Response(
        JSON.stringify({ error: "No admin users found to notify" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const adminUserIds = adminRoles.map((r) => r.user_id).filter(Boolean);

    const { data: adminProfiles, error: profilesError } = await supabaseClient
      .from("profiles")
      .select("email, full_name")
      .in("id", adminUserIds);

    if (profilesError || !adminProfiles || adminProfiles.length === 0) {
      console.error("Failed to fetch admin profiles:", profilesError);
      return new Response(
        JSON.stringify({ error: "No admin profiles found" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const { user_id, email, full_name, company_code, phone, position }: NewUserNotification = await req.json();

    console.log("New user registration notification:", { email, full_name, company_code });

    const adminDashboardUrl = `${req.headers.get("origin") || "https://app.alepheng.co.za"}/admin-dashboard`;

    // Send notification email to all admin users
    const emailResults = [];
    for (const adminProfile of adminProfiles) {
      if (!adminProfile?.email) continue;

      try {
        const emailResponse = await resend.emails.send({
          from: "Aleph Engineering <onboarding@resend.dev>",
          to: [adminProfile.email],
          subject: "🔔 New User Registration - Approval Required",
          html: simpleOperationalEmail({
            eyebrow: "Team access",
            title: "New user approval required",
            greeting: `Hi ${firstName(adminProfile.full_name || "Admin")},`,
            intro: "A new team member has registered. Review their details before granting access to shared operational data.",
            details: [
              ["Name", full_name || "Not provided"],
              ["Email", email],
              ["Phone", phone || "Not provided"],
              ["Position", position || "Not provided"],
              ["Company code", company_code || "Not provided"],
            ],
            ctaLabel: "Review user access",
            ctaUrl: adminDashboardUrl,
            footerNote: "Only approve people you recognise as Aleph team members.",
          }),
        });
        emailResults.push({ email: adminProfile.email, success: true, response: emailResponse });
        console.log(`Admin notification sent to ${adminProfile.email}`);
      } catch (emailErr) {
        console.error(`Failed to send to ${adminProfile.email}:`, emailErr);
        emailResults.push({ email: adminProfile.email, success: false, error: String(emailErr) });
      }
    }

    console.log("Admin notification emails completed:", emailResults.length);

    return new Response(JSON.stringify({ success: true, emailResults }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in notify-admin-new-user function:", error);
    return new Response(
      JSON.stringify({ error: "An internal error occurred" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
