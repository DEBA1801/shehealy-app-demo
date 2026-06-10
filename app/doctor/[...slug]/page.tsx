import { redirect } from 'next/navigation';

function appendSearchParams(pathname: string, searchParams: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') {
      params.set(key, value);
      continue;
    }

    for (const entry of value ?? []) {
      params.append(key, entry);
    }
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export default async function LegacyDoctorRoute(props: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  const pathname = slug.length ? `/healer/${slug.join('/')}` : '/healer';

  redirect(appendSearchParams(pathname, searchParams));
}
