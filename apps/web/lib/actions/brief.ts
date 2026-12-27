'use server';

import { createServerClient } from '@govirall/db/server';
import { createAdminClient } from '@govirall/db/admin';
import { newIdeaFor } from '@/lib/another-idea';

/** "Give me another idea" on Today. */
export async function anotherIdea() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not signed in' };
  return newIdeaFor(createAdminClient(), user.id);
}
