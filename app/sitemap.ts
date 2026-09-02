import { MetadataRoute } from 'next';
import { listHealers } from '@/src/shared/lib/healers';
import { getAppBaseUrl } from '@/src/shared/lib/notifications/config';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();

  const staticRoutes = [
    '',
    '/about',
    '/contact',
    '/donate',
    '/eiva',
    '/healers',
    '/cookies',
    '/privacy-policy',
    '/term-of-use',
    '/terms-and-conditions',
    '/refund-policy',
    '/donation-policy',
    '/ai-consent',
    '/services/womens-wellbeing',
    '/services/therapy-healing',
    '/services/stress-anxiety',
    '/services/mental-health',
    '/services/relationship-family',
    '/services/wellness-programs',
  ];

  const staticEntries = staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1.0 : route.startsWith('/services') ? 0.8 : 0.7,
  }));

  try {
    const healers = await listHealers();
    const healerEntries = healers.map((healer) => ({
      url: `${baseUrl}/healers/${healer.slug}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));

    return [...staticEntries, ...healerEntries];
  } catch (error) {
    console.error('Failed to query healers for sitemap generation, generating static only:', error);
    return staticEntries;
  }
}
