import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { createAdminClient, createSessionClient } from '@/lib/appwrite/admin';
import { SESSION_COOKIE } from '@/lib/appwrite/ids';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { recordAdminLoginFailure } from '@/lib/security-alerts';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const LOGIN_WINDOW_MS = 60_000;
const LOGIN_IP_LIMIT = 10;
const LOGIN_EMAIL_LIMIT = 10;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rlIp = rateLimit(`admin-login:ip:${ip}`, {
    limit: LOGIN_IP_LIMIT,
    windowMs: LOGIN_WINDOW_MS,
  });
  if (!rlIp.ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const rlEmail = rateLimit(`admin-login:email:${email}`, {
    limit: LOGIN_EMAIL_LIMIT,
    windowMs: LOGIN_WINDOW_MS,
  });
  if (!rlEmail.ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  if (!adminEmail || email !== adminEmail) {
    void recordAdminLoginFailure({ ip, email });
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { account } = createAdminClient();
    const session = await account.createEmailPasswordSession(
      parsed.data.email,
      parsed.data.password,
    );

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, session.secret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      expires: new Date(session.expire),
    });
    return res;
  } catch (e) {
    console.error(e);
    void recordAdminLoginFailure({ ip, email });
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  const sessionSecret = cookieStore.get(SESSION_COOKIE)?.value;

  if (sessionSecret) {
    try {
      const { account } = createSessionClient(sessionSecret);
      await account.deleteSession({ sessionId: 'current' });
    } catch {
      // Still clear the cookie; do not leak revoke errors to the client.
    }
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
