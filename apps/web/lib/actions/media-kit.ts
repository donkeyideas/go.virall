'use server';

import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import type { RateCard } from '@/lib/media-kit';

export type KitForm = {
  public: boolean;
  headline: string;
  long_bio: string;
  contact_email: string;
  booking_url: string;
  rate_cards: RateCard[];
};

export async function getMyKit(): Promise<{ handle: string | null; kit: KitForm | null; exists: boolean } | { error: string }> {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };
  const admin = createAdminClient();
  const [{ data: u }, { data: k }] = await Promise.all([
    admin.from('users').select('handle, email').eq('id', user.id).maybeSingle(),
    admin.from('media_kits').select('public, headline, long_bio, contact_email, booking_url, rate_cards').eq('user_id', user.id).maybeSingle(),
  ]);
  return {
    handle: u?.handle ?? null,
    exists: !!k,
    kit: k
      ? { public: k.public, headline: k.headline ?? '', long_bio: k.long_bio ?? '', contact_email: k.contact_email ?? '', booking_url: k.booking_url ?? '', rate_cards: Array.isArray(k.rate_cards) ? k.rate_cards : [] }
      : { public: true, headline: '', long_bio: '', contact_email: u?.email ?? user.email ?? '', booking_url: '', rate_cards: [] },
  };
}

export async function saveMyKit(form: KitForm): Promise<{ success: true; handle: string } | { error: string }> {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };
  const admin = createAdminClient();
  const { data: u } = await admin.from('users').select('handle').eq('id', user.id).maybeSingle();
  if (!u?.handle) return { error: 'Set a handle in Account first' };

  const email = form.contact_email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'That contact email looks wrong' };
  const url = form.booking_url.trim();
  if (url && !/^https?:\/\//i.test(url)) return { error: 'Booking link should start with https://' };

  const row = {
    user_id: user.id,
    slug: u.handle,
    public: !!form.public,
    headline: form.headline.trim().slice(0, 140) || null,
    long_bio: form.long_bio.trim().slice(0, 1500) || null,
    contact_email: email || null,
    booking_url: url || null,
    rate_cards: (form.rate_cards ?? [])
      .map((r) => ({ deliverable: String(r.deliverable ?? '').trim().slice(0, 80), price: String(r.price ?? '').trim().slice(0, 30) }))
      .filter((r) => r.deliverable)
      .slice(0, 10),
    last_refreshed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const { error } = await admin.from('media_kits').upsert(row, { onConflict: 'user_id' });
  if (error) return { error: error.code === '23505' ? 'That link is taken. Change your handle in Account.' : error.message };
  return { success: true, handle: u.handle };
}
