import type { Metadata } from 'next';

import { RelationshipFamilyPage } from '@/src/features/public/services/RelationshipFamilyPage';

export const metadata: Metadata = {
  title: 'Relationship & Family Support | SheHealy',
  description:
    'Empathetic counseling and support for couples, marriages, families, parenting dynamics, conflict resolution, and social connection. Find guidance on building healthy, strong connections.',
};

export default function RelationshipFamilyRoute() {
  return <RelationshipFamilyPage />;
}
