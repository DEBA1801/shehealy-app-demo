function buildContentSecurityPolicy() {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://www.googletagmanager.com https://connect.facebook.net",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.pexels.com https://*.supabase.co https://www.google-analytics.com https://www.googletagmanager.com https://www.facebook.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://*.twilio.com wss://*.twilio.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com",
    "frame-src 'self' https://api.razorpay.com https://*.razorpay.com",
    "media-src 'self' blob: https://*.twilio.com",
    'upgrade-insecure-requests',
  ].join('; ');
}

function buildSecurityHeaders(params) {
  return [
    {
      key: params.enforceCsp
        ? 'Content-Security-Policy'
        : 'Content-Security-Policy-Report-Only',
      value: buildContentSecurityPolicy(),
    },
    {
      key: 'Strict-Transport-Security',
      value: 'max-age=31536000; includeSubDomains; preload',
    },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value:
        'camera=(self), microphone=(self), geolocation=(), payment=(self), usb=()',
    },
  ];
}

const nextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: buildSecurityHeaders({
          enforceCsp: process.env.CSP_ENFORCE === 'true',
        }),
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
      {
        protocol: 'https',
        hostname: 'mdcrariiwcnbhsklwrfd.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;
