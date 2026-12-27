import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { buildTodayData } from '@/lib/today-data';
import { TodayView } from './today-view';

/**
 * Today (Dec 2026 redesign): one idea to post, the score with the fastest way
 * to raise it, followers, this week's posts and where the followers are.
 * ?account=<id> narrows everything except the idea to one account.
 */
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { account } = await searchParams;
  const data = await buildTodayData(createAdminClient(), user!.id, account);
  return <TodayView data={data} />;
}
