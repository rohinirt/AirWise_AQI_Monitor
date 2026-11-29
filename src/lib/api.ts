import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { UpstreamError } from './http';
import { allow } from './ratelimit';

export function guard(req: Request, max = 60): NextResponse | null {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  return allow(ip, max) ? null : NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 });
}

export function fail(e: unknown): NextResponse {
  if (e instanceof ZodError) return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  if (e instanceof UpstreamError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error('[api]', e);
  return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
}

export const ok = (data: unknown, maxAge = 900) =>
  NextResponse.json(data, { headers: { 'Cache-Control': `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` } });
