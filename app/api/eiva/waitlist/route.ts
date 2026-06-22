import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { RATE_LIMIT_POLICIES } from '@/src/shared/lib/rateLimit';
import {
  enforceRateLimit,
  enforceRequestBodyLimit,
  getRequestIp,
  rateLimitErrorResponse,
} from '@/src/shared/lib/rateLimitServer';

const WEBHOOK_URL = process.env.EIVA_WAITLIST_GOOGLE_SHEETS_WEBHOOK_URL;

async function sendWelcomeEmail(email: string, name: string) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM_ADDRESS || 'info@shehealy.com';

  if (!resendApiKey) {
    console.warn("RESEND_API_KEY is not configured. Skipping welcome email.");
    return;
  }

  try {
    const resend = new Resend(resendApiKey);
    await resend.emails.send({
      from: emailFrom,
      to: email.trim(),
      subject: "You're on the Eiva Waitlist! 🤍",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Welcome to the Eiva Waitlist</title>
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
                color: #9d77f2;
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
                line-height: 1.6;
                color: #5d5370;
                margin-top: 0;
                margin-bottom: 20px;
              }
              .highlight {
                color: #9d77f2;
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
              <div class="logo">SheHealy / Eiva</div>
              <h1>Meet <span class="highlight">Eiva.</span></h1>
              <p>Hi ${name.trim()},</p>
              <p>Thank you for joining the waitlist for Eiva, our emotionally intelligent virtual assistant.</p>
              <p>We are building Eiva carefully, responsibly, and with human wellbeing at the heart of everything we do. Your interest and feedback are incredibly valuable to us as we shape this experience.</p>
              <p>We'll keep you updated on our progress and let you know the moment Eiva is ready for you to try.</p>
              <div class="footer">
                <p style="margin: 0; font-size: 14px;">Warmly,</p>
                <p style="margin: 0; font-size: 14px; font-weight: 600; color: #2a203c;">The SheHealy Team</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });
    console.log(`Welcome email successfully sent to ${email}`);
  } catch (error) {
    console.error("Failed to send welcome email:", error);
  }
}

export async function GET() {
  if (!WEBHOOK_URL) {
    console.warn("EIVA_WAITLIST_GOOGLE_SHEETS_WEBHOOK_URL is not set.");
    return NextResponse.json({ count: 0, warning: "Webhook URL not configured" });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(WEBHOOK_URL, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json({ count: typeof data.count === 'number' ? data.count : 0 });
  } catch (error) {
    console.error("Error fetching waitlist count from Google Sheets:", error);
    return NextResponse.json({ count: 0, error: "Failed to fetch count" });
  }
}

export async function POST(request: NextRequest) {
  let body: { name?: unknown; email?: unknown; city?: unknown };
  try {
    enforceRequestBodyLimit(request, 16_384);
    body = await request.json();
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }

    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { name, email, city } = body;

  if (typeof name !== 'string' || !name.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (typeof email !== 'string' || !email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  if (typeof city !== 'string' || !city.trim()) {
    return NextResponse.json({ error: "City is required" }, { status: 400 });
  }

  try {
    await Promise.all([
      enforceRateLimit({
        routeKey: 'waitlist:ip',
        identifier: getRequestIp(request),
        policy: RATE_LIMIT_POLICIES.waitlistIp,
      }),
      enforceRateLimit({
        routeKey: 'waitlist:email',
        identifier: email,
        policy: RATE_LIMIT_POLICIES.waitlistEmail,
      }),
    ]);
  } catch (error) {
    const rateLimitResponse = rateLimitErrorResponse(error);

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    throw error;
  }

  if (!WEBHOOK_URL) {
    console.warn("EIVA_WAITLIST_GOOGLE_SHEETS_WEBHOOK_URL is not set. Simulating signup.");
    // Send email asynchronously in the background
    void sendWelcomeEmail(email, name);
    return NextResponse.json({ success: true, count: 0, warning: "Webhook URL not configured" });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        city: city.trim(),
      }),
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    if (data && data.success) {
      // Send email asynchronously in the background
      void sendWelcomeEmail(email, name);
      return NextResponse.json({ success: true, count: typeof data.count === 'number' ? data.count : 0 });
    } else {
      throw new Error(data?.error || "Google Sheets script returned unsuccessful response");
    }
  } catch (error: any) {
    console.error("Error posting waitlist entry to Google Sheets:", error);
    return NextResponse.json({ error: error.message || "Failed to join waitlist. Please try again later." }, { status: 500 });
  }
}
