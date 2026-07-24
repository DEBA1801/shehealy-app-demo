import { MetadataRoute } from 'next';
import { getAppBaseUrl } from '@/src/shared/lib/notifications/config';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/healer/',
        '/healie/',
        '/api/',
        '/auth/',
        '/chat',
        '/eiva-session',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
