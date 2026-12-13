import { handleRoute, parseBody, ApiError } from '../../_lib/handler';
import { UpdateInvoiceInput } from '@govirall/api-types';
import { emailInvoice } from '@/lib/notify';

// PATCH /api/invoices/[id]
export const PATCH = handleRoute(async ({ req, userId, params, supabase }) => {
  const body = await parseBody(req, UpdateInvoiceInput);

  const { data, error } = await supabase
    .from('invoices')
    .update(body)
    .eq('id', params!.id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw ApiError.badRequest(error.message);
  if (!data) throw ApiError.notFound('Invoice not found');

  return data;
});

// POST /api/invoices/[id]?action=send|mark-sent|mark-paid|cancel
// send = emails the brand for real; mark-sent = the creator delivered it themselves.
export const POST = handleRoute(async ({ req, userId, params, supabase }) => {
  const action = req.nextUrl.searchParams.get('action');

  const { data: invoice, error: fetchError } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', params!.id)
    .eq('user_id', userId)
    .single();

  if (fetchError || !invoice) throw ApiError.notFound('Invoice not found');

  let newStatus: string;

  switch (action) {
    case 'send': {
      if (invoice.status !== 'draft') throw ApiError.badRequest('Can only send draft invoices');
      const { data: me } = await supabase.from('users').select('display_name, email').eq('id', userId).maybeSingle();
      const ok = await emailInvoice(invoice, { name: me?.display_name ?? null, email: me?.email ?? null });
      if (!ok) throw ApiError.badRequest(`Couldn't email ${invoice.brand_name} at ${invoice.brand_email}. Check the address, or send it yourself and use Mark as sent.`);
      newStatus = 'sent';
      break;
    }
    case 'mark-sent':
      if (invoice.status !== 'draft') throw ApiError.badRequest('Can only mark draft invoices as sent');
      newStatus = 'sent';
      break;
    case 'mark-paid':
      if (!['sent', 'viewed', 'overdue'].includes(invoice.status))
        throw ApiError.badRequest('Invoice must be sent, viewed, or overdue to mark as paid');
      newStatus = 'paid';
      break;
    case 'cancel':
      if (invoice.status === 'paid') throw ApiError.badRequest('Cannot cancel a paid invoice');
      newStatus = 'cancelled';
      break;
    default:
      throw ApiError.badRequest('Invalid action. Use send, mark-sent, mark-paid, or cancel.');
  }

  const updates: Record<string, unknown> = { status: newStatus };
  if (action === 'send' || action === 'mark-sent') updates.sent_at = new Date().toISOString();
  if (action === 'mark-paid') updates.paid_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('invoices')
    .update(updates)
    .eq('id', params!.id)
    .select()
    .single();

  if (error) throw ApiError.badRequest(error.message);

  return data;
});
