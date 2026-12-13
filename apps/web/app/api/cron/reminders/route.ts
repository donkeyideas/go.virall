import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@govirall/db/admin';
import { sendPush, sendEmail, emailConfigured, reminderEmail } from '@/lib/notify';

export const maxDuration = 120;

/**
 * GET /api/cron/reminders   (every 15 minutes, from .github/workflows/cron.yml)
 *
 * Go Virall doesn't post for anyone. "Plan it" is a promise to remind you,
 * and this keeps it: a push at the planned time (tap opens the post with the
 * caption ready to copy), or an email if the app isn't installed.
 * Each planned post is reminded once (posts.reminded_at).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = Date.now();
  const { data: due, error } = await admin
    .from('posts')
    .select('id, user_id, platform, hook, caption, hashtags, scheduled_at')
    .eq('status', 'scheduled')
    .is('reminded_at', null)
    .gte('scheduled_at', new Date(now - 2 * 3600_000).toISOString()) // missed by up to 2h still gets one
    .lte('scheduled_at', new Date(now + 5 * 60_000).toISOString())
    .limit(300);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let pushed = 0;
  let emailed = 0;
  for (const p of due ?? []) {
    // Claim it first so an overlapping run can't remind twice.
    const { data: claimed } = await admin.from('posts').update({ reminded_at: new Date().toISOString() }).eq('id', p.id).is('reminded_at', null).select('id');
    if (!claimed?.length) continue;

    const platform = p.platform.charAt(0).toUpperCase() + p.platform.slice(1);
    const n = await sendPush(
      p.user_id,
      { title: `Time to post on ${platform}`, body: p.hook || 'Your planned post is ready. Tap to copy the caption.', data: { url: '/compose', postId: p.id } },
      admin,
    );
    if (n > 0) {
      pushed++;
      continue;
    }
    if (!emailConfigured()) continue;
    const { data: u } = await admin.from('users').select('email, notification_prefs').eq('id', p.user_id).maybeSingle();
    if (!u?.email || u.notification_prefs?.post_reminders_email === false) continue;
    const m = reminderEmail(p, p.user_id);
    if (await sendEmail({ to: u.email, ...m })) emailed++;
  }

  return NextResponse.json({ due: due?.length ?? 0, pushed, emailed });
}
