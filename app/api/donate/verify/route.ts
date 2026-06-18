import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabaseServer } from '@/lib/supabase-server';
import { verifyRazorpayCheckoutSignature } from '@/src/shared/lib/payments/razorpay';

// Helper to send the thank-you email (same template as main route)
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
  } catch (error) {
    console.error("Failed to send thank-you email:", error);
  }
}

// POST /api/donate/verify - Verify Razorpay payment signature
export async function POST(request: NextRequest) {
  let body: {
    donationId?: unknown;
    razorpay_payment_id?: unknown;
    razorpay_order_id?: unknown;
    razorpay_signature?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const {
    donationId,
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_signature,
  } = body;

  if (
    typeof donationId !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_signature !== 'string'
  ) {
    return NextResponse.json({ error: 'donationId, razorpay_payment_id, razorpay_order_id, and razorpay_signature are required' }, { status: 400 });
  }

  try {
    // 1. Verify checkout signature locally
    const isValid = verifyRazorpayCheckoutSignature({
      orderId: razorpay_order_id.trim(),
      paymentId: razorpay_payment_id.trim(),
      signature: razorpay_signature.trim(),
    });

    if (!isValid) {
      // Record failure in DB
      await supabaseServer
        .from('donations')
        .update({ status: 'failed' })
        .eq('id', donationId);

      return NextResponse.json({ error: 'Razorpay payment signature verification failed.' }, { status: 400 });
    }

    // 2. Fetch current donation record to get amount and info
    const { data: donation, error: fetchError } = await supabaseServer
      .from('donations')
      .select('*')
      .eq('id', donationId)
      .single();

    if (fetchError || !donation) {
      throw new Error(fetchError?.message || 'Donation record not found.');
    }

    // 3. Update donation status to completed
    const { error: updateError } = await supabaseServer
      .from('donations')
      .update({
        status: 'completed',
        razorpay_payment_id: razorpay_payment_id.trim(),
        razorpay_signature: razorpay_signature.trim(),
      })
      .eq('id', donationId);

    if (updateError) {
      throw updateError;
    }

    // 4. Send thank-you email asynchronously in background
    void sendThankYouEmail(
      donation.email,
      donation.name,
      Number(donation.amount),
      donation.currency,
      donation.frequency
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error verifying donation payment:', error);
    return NextResponse.json({ error: error.message || 'Verification failed.' }, { status: 500 });
  }
}
