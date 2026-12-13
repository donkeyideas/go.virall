import { handleRoute, ApiError } from '../_lib/handler';

// GET /api/media-kit -- get current user's media kit
export const GET = handleRoute(async ({ userId, supabase }) => {

  const { data, error } = await supabase
    .from('media_kits')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !data) throw ApiError.notFound('Media kit not found');

  return data;
});

// PATCH /api/media-kit -- update media kit
export const PATCH = handleRoute(async ({ req, userId, supabase }) => {
  const raw = await req.json().catch(() => ({}));
  // Only fields a creator may set; user_id and slug come from the server.
  const ALLOWED = ['public', 'headline', 'long_bio', 'rate_cards', 'contact_email', 'booking_url', 'theme', 'brand_logos', 'testimonials'] as const;
  const body = Object.fromEntries(Object.entries(raw ?? {}).filter(([k]) => (ALLOWED as readonly string[]).includes(k)));
  const { data: me } = await supabase.from('users').select('handle').eq('id', userId).maybeSingle();

  const { data, error } = await supabase
    .from('media_kits')
    .upsert(
      { ...body, user_id: userId, slug: me?.handle ?? userId, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    )
    .select()
    .single();

  if (error) throw ApiError.badRequest(error.message);

  return data;
});
