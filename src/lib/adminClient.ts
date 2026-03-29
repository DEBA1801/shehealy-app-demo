export async function isAdminSession(accessToken: string): Promise<boolean> {
  const response = await fetch('/api/admin/me', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return false;
  }

  const data = (await response.json()) as { authenticated?: boolean };
  return data.authenticated === true;
}
