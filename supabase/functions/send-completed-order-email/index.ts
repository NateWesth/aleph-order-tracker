import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';
import { APP_URL, esc, simpleOperationalEmail } from '../_shared/operational-email.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface EmailRequest {
  orderId: string;
  orderNumber: string;
  companyName: string;
  recipients: Array<{
    id: string;
    email: string;
    name: string | null;
  }>;
  files: Array<{
    id: string;
    file_name: string;
    file_url: string;
    file_type: string;
    mime_type: string | null;
  }>;
}

const serve_handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting completed order email function...');

    // Validate authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Bearer token required' }),
        { status: 401, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const supabaseAuth = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Check for SendGrid API key
    const sendGridApiKey = Deno.env.get('SENDGRID_API_KEY');
    if (!sendGridApiKey) {
      console.error('SENDGRID_API_KEY environment variable is not set');
      return new Response(
        JSON.stringify({ error: 'SendGrid API key not configured' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Parse request body
    const emailRequest: EmailRequest = await req.json();
    console.log('Email request received:', {
      orderId: emailRequest.orderId,
      orderNumber: emailRequest.orderNumber,
      recipientCount: emailRequest.recipients.length,
      fileCount: emailRequest.files.length
    });

    if (!emailRequest.recipients || emailRequest.recipients.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No recipients provided' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Prepare email content
    const subject = `Completed Order Files - Order #${emailRequest.orderNumber}`;
    
    const fileContent = emailRequest.files.length > 0
      ? `<div style="margin-top:22px"><p style="margin:0 0 8px;font-size:12px;font-weight:750;color:#171b1e">Order files</p>${emailRequest.files.map(file =>
        `<div style="padding:10px 0;border-bottom:1px solid #e5e8ea"><a href="${esc(file.file_url)}" target="_blank" download="${esc(file.file_name)}" style="color:#087f8c;text-decoration:underline;font-size:12px">${esc(file.file_name)}</a><span style="font-size:11px;color:#788087"> · ${esc(file.file_type)}</span></div>`
      ).join('')}<p style="margin:10px 0 0;font-size:11px;line-height:1.5;color:#687078">Select a file name to download it securely.</p></div>`
      : '<p style="margin:20px 0 0;font-size:12px;color:#687078">No files are attached to this order.</p>';

    const emailContent = simpleOperationalEmail({
      eyebrow: 'Completed order',
      title: `${emailRequest.orderNumber} is complete`,
      greeting: 'Hello,',
      intro: `Order ${emailRequest.orderNumber} for ${emailRequest.companyName} has been completed. The saved order details and available files are ready to review.`,
      details: [
        ['Order', emailRequest.orderNumber],
        ['Company', emailRequest.companyName],
        ['Status', 'Completed'],
        ['Files', emailRequest.files.length],
      ],
      contentHtml: fileContent,
      ctaLabel: 'Open completed orders',
      ctaUrl: `${APP_URL}/admin-dashboard`,
      footerNote: 'This is an automated order update from Aleph Engineering and Supplies.',
    });

    // Don't try to attach files - instead send download links
    console.log(`Email will contain download links for ${emailRequest.files.length} files`);

    console.log(`Sending emails to ${emailRequest.recipients.length} recipients with download links`);

    // Send emails using SendGrid
    let sent = 0;
    let failed = 0;
    const failedEmails: string[] = [];

    for (const recipient of emailRequest.recipients) {
      try {
        const emailData: any = {
          personalizations: [
            {
              to: [{ email: recipient.email, name: recipient.name || undefined }],
              subject: subject
            }
          ],
          from: {
            email: 'noreply@alepheng.co.za',
            name: 'Aleph Order Tracker'
          },
          content: [
            {
              type: "text/html",
              value: emailContent
            }
          ]
        };

        // No need for attachments since we're sending download links
        console.log(`Sending email to ${recipient.email}`);

        const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${sendGridApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(emailData),
        });

        if (response.ok) {
          console.log(`Email sent successfully to ${recipient.email}`);
          sent++;
        } else {
          const errorText = await response.text();
          console.error(`SendGrid API error for ${recipient.email}:`, response.status, errorText);
          failed++;
          failedEmails.push(recipient.email);
        }
      } catch (error) {
        console.error(`Error sending email to ${recipient.email}:`, error);
        failed++;
        failedEmails.push(recipient.email);
      }
    }

    console.log(`Email sending completed: ${sent} sent, ${failed} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        sent,
        failed,
        failedEmails,
        message: `Successfully sent ${sent} emails${failed > 0 ? `, ${failed} failed` : ''}`
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );

  } catch (error: any) {
    console.error('Error in send-completed-order-email function:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
};

serve(serve_handler);
