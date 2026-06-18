import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabaseServer } from '@/lib/supabase-server';
import { createRazorpayOrder, getRazorpayKeyId } from '@/src/shared/lib/payments/razorpay';


// Helper to send the thank-you email using Resend
async function sendThankYouEmail(email: string, name: string, amount: number, currency: string, frequency: string) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM_ADDRESS || 'info@shehealy.com';

  if (!resendApiKey) {
    console.warn("RESEND_API_KEY is not configured. Skipping thank-you email.");
    return;
  }

  const formattedAmount = `${currency === 'INR' ? '₹' : '$'}${amount}`;
  const frequencyText = frequency === 'monthly' ? 'monthly contribution' : 'gift';

  try {
    const resend = new Resend(resendApiKey);
    await resend.emails.send({
      from: emailFrom,
      to: email.trim(),
      subject: "Thank you for supporting SheHealy 🤍",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Thank You for Your Support</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                background-color: #faf8fc;
                color: #2a203c;
                margin: 0;
                padding: 40px 20px;
              }
              .container {
                max-width: 540px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 24px;
                padding: 40px;
                box-shadow: 0 8px 30px rgba(157, 125, 216, 0.05);
                border: 1px solid rgba(238, 227, 255, 0.5);
              }
              .logo {
                font-size: 20px;
                font-weight: 700;
                color: #ae87ef;
                margin-bottom: 30px;
                letter-spacing: -0.02em;
              }
              h1 {
                font-size: 24px;
                font-weight: 600;
                line-height: 1.25;
                color: #2a203c;
                margin-top: 0;
                margin-bottom: 16px;
                letter-spacing: -0.03em;
              }
              p {
                font-size: 16px;
                line-height: 1.65;
                color: #5d5370;
                margin-top: 0;
                margin-bottom: 20px;
              }
              .receipt-badge {
                display: inline-block;
                background-color: #f7f2ff;
                border: 1px solid #dfcdfd;
                border-radius: 12px;
                padding: 12px 20px;
                font-size: 18px;
                font-weight: 700;
                color: #31293f;
                margin-bottom: 24px;
              }
              .highlight {
                color: #ae87ef;
                font-weight: 600;
              }
              .footer {
                margin-top: 40px;
                border-top: 1px solid #eee3ff;
                padding-top: 24px;
                font-size: 14px;
                color: #9d92b0;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="logo">SheHealy</div>
              <h1>A heart as wide as the world.</h1>
              <p>Dear ${name.trim()},</p>
              
              <p>We are writing to you with deep gratitude. We have received your generous support:</p>
              
              <div class="receipt-badge">
                Amount: ${formattedAmount} (${frequencyText})
              </div>
              
              <p>Your contribution directly helps us:</p>
              <ul>
                <li style="margin-bottom: 8px; font-size: 15px; color: #5d5370;"><strong style="color: #2a203c;">Sponsor Sessions</strong>: Cover consultation and therapy fees for women experiencing financial crisis.</li>
                <li style="margin-bottom: 8px; font-size: 15px; color: #5d5370;"><strong style="color: #2a203c;">Keep Eiva Free</strong>: Maintain our AI guidance companion so she remains free and private for everyone.</li>
                <li style="margin-bottom: 8px; font-size: 15px; color: #5d5370;"><strong style="color: #2a203c;">Outreach Workshops</strong>: Conduct community health seminars to break long-standing taboos.</li>
              </ul>
              
              <p>Because of your kind gesture, one more woman will find a safe, non-judgmental space to talk about her health. One more story will find a compassionate listener.</p>
              
              <p>We will keep you updated on the progress of our mission through our quarterly updates.</p>
              
              <div class="footer">
                <p style="margin: 0; font-size: 14px;">With our warmest appreciation,</p>
                <p style="margin: 4px 0 0 0; font-size: 14px; font-weight: 600; color: #2a203c;">Dr. Geetika & Dr. Devesh Rawat</p>
                <p style="margin: 0; font-size: 12px; color: #9d92b0;">Founders, SheHealy</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });
    console.log(`Donation thank-you email successfully sent to ${email}`);
  } catch (error) {
    console.error("Failed to send thank-you email:", error);
  }
}

// GET /api/donate - Fetch completed donations for the Wall of Support
export async function GET() {
  try {
    const { data, error } = await supabaseServer
      .from('donations')
      .select('id, name, amount, currency, message, created_at, is_anonymous')
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      // Gracefully handle case where database migration has not been pushed/applied yet
      if (error.code === '42P01') {
        console.warn('public.donations table does not exist in Supabase. Returning empty list.');
        return NextResponse.json({ success: true, donations: [], warning: 'Migration pending' });
      }
      throw error;
    }

    return NextResponse.json({ success: true, donations: data || [] });
  } catch (error: any) {
    console.error('Error fetching donations:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch donations' }, { status: 500 });
  }
}

// POST /api/donate - Record a new donation
export async function POST(request: NextRequest) {
  let body: {
    name?: unknown;
    email?: unknown;
    amount?: unknown;
    currency?: unknown;
    frequency?: unknown;
    is_anonymous?: unknown;
    message?: unknown;
    payment_method?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const {
    name,
    email,
    amount,
    currency = 'INR',
    frequency = 'once',
    is_anonymous = false,
    message = '',
    payment_method,
  } = body;

  // Validate fields
  if (typeof email !== 'string' || !email.trim()) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  }
  if (typeof amount !== 'number' || amount <= 0) {
    return NextResponse.json({ error: 'Valid amount is required' }, { status: 400 });
  }
  if (typeof payment_method !== 'string' || !['upi', 'card', 'bank'].includes(payment_method)) {
    return NextResponse.json({ error: 'Valid payment method is required' }, { status: 400 });
  }

  const displayName = is_anonymous || typeof name !== 'string' || !name.trim() ? 'Anonymous' : name.trim();

  try {
    const isOnlinePayment = ['upi', 'card'].includes(payment_method);
    const initialStatus = isOnlinePayment ? 'pending' : 'completed';

    // Insert donation record into Supabase
    const { data: donation, error } = await supabaseServer
      .from('donations')
      .insert({
        name: displayName,
        email: email.trim(),
        amount,
        currency,
        frequency,
        is_anonymous: !!is_anonymous,
        message: typeof message === 'string' ? message.trim() : '',
        payment_method,
        status: initialStatus,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '42P01') {
        return NextResponse.json({ 
          error: 'The donations table does not exist in Supabase yet. Please run database migrations (e.g. `npx supabase db push`).' 
        }, { status: 400 });
      }
      throw error;
    }

    if (isOnlinePayment) {
      try {
        const amountSubunits = Math.round(amount * 100);
        // Create the Razorpay Order
        const order = await createRazorpayOrder({
          amount: amountSubunits,
          currency: 'INR',
          receipt: donation.id,
          notes: {
            donation_id: donation.id,
            email: email.trim(),
            name: displayName,
          }
        });

        // Save the order ID back to the donation record
        const { error: updateError } = await supabaseServer
          .from('donations')
          .update({ razorpay_order_id: order.id })
          .eq('id', donation.id);

        if (updateError) {
          throw updateError;
        }

        return NextResponse.json({
          success: true,
          requiresRazorpay: true,
          keyId: getRazorpayKeyId(),
          order,
          donationId: donation.id
        });
      } catch (rzpErr: any) {
        console.error('Failed to create Razorpay Order for donation:', rzpErr);
        // Mark donation status as failed
        await supabaseServer
          .from('donations')
          .update({ status: 'failed' })
          .eq('id', donation.id);
        
        throw new Error(rzpErr.message || 'Razorpay order creation failed.');
      }
    }

    // Trigger email notification immediately for manual Bank Transfer
    void sendThankYouEmail(email.trim(), displayName, amount, currency as string, frequency as string);

    return NextResponse.json({ success: true, donation });
  } catch (error: any) {
    console.error('Error recording donation:', error);
    return NextResponse.json({ error: error.message || 'Failed to process donation record' }, { status: 500 });
  }
}
