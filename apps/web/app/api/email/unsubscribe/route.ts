import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@govirall/db/admin';
import { checkUnsubToken, SITE } from '@/lib/notify';

const KEYS = new Set(['morning_brief_email', 'post_reminders_email', 'product_email']);
const WHAT: Record<string, string> = {
  morning_brief_email: 'Morning Brief emails',
  post_reminders_email: 'post reminder emails',
  product_email: 'emails about your plan and new features',
};

async function unsubscribe(req: NextRequest): Promise<string | null> {
  const u = req.nextUrl.searchParams.get('u') ?? '';
  const k = req.nextUrl.searchParams.get('k') ?? '';
  const t = req.nextUrl.searchParams.get('t') ?? '';
  if (!u || !KEYS.has(k) || !checkUnsubToken(u, k, t)) return null;
  const admin = createAdminClient();
  const { data } = await admin.from('users').select('notification_prefs').eq('id', u).maybeSingle();
  if (!data) return null;
  const prefs = { ...(data.notification_prefs ?? {}), [k]: false };
  const { error } = await admin.from('users').update({ notification_prefs: prefs }).eq('id', u);
  return error ? null : k;
}

function page(key: string | null): NextResponse {
  const ok = !!key;
  const msg = key
    ? `You won't get ${WHAT[key]} anymore. You can turn them back on in Settings.`
    : "That link didn't work. You can turn emails off in Settings instead.";
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Go Virall</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.5;">
<h1 style="font-family:Georgia,serif;font-weight:normal;">${ok ? 'Done.' : 'Hmm.'}</h1><p>${msg}</p><p><a href="${SITE}/settings">Open Settings</a></p></body></html>`;
  return new NextResponse(html, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

/** Link click from the email footer. */
export async function GET(req: NextRequest) {
  return page(await unsubscribe(req));
}

/** One-click unsubscribe from the mail app (List-Unsubscribe-Post, RFC 8058). */
export async function POST(req: NextRequest) {
  const ok = !!(await unsubscribe(req));
  return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
}
