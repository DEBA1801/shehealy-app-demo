import { NextRequest, NextResponse } from 'next/server';

function buildRedirectUrl(request: NextRequest, path: string[] | undefined): URL {
  const pathname = path?.length ? `/api/healer/${path.join('/')}` : '/api/healer';
  const url = new URL(pathname, request.url);
  url.search = request.nextUrl.search;
  return url;
}

function redirectLegacyApi(request: NextRequest, path: string[] | undefined): NextResponse {
  return NextResponse.redirect(buildRedirectUrl(request, path), 307);
}

type LegacyDoctorApiProps = {
  params: Promise<{ path?: string[] }>;
};

export async function GET(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}

export async function POST(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}

export async function PUT(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}

export async function PATCH(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}

export async function DELETE(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}

export async function OPTIONS(request: NextRequest, props: LegacyDoctorApiProps) {
  return redirectLegacyApi(request, (await props.params).path);
}
