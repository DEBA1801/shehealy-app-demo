import AdminInvitationAcceptPage from '@/src/features/admin/components/AdminInvitationAcceptPage';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

export default async function AdminInvitationPage({ params }: Props) {
  const { token } = await params;
  return <AdminInvitationAcceptPage token={token} />;
}
