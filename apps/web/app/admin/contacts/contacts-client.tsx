'use client';

import { useState, useCallback, useMemo } from 'react';
import { AdminStatCard } from '../_components/AdminStatCard';
import { AdminTable, type AdminColumn } from '../_components/AdminTable';
import { AdminStatusBadge } from '../_components/AdminStatusBadge';
import { AdminModal } from '../_components/AdminModal';
import { AdminTabs } from '../_components/AdminTabs';
import { updateTicket, deleteTicket, sendFollowerReply, replyAllFollowerTickets, closeSpamTickets, deleteDoneTickets, deleteFlaggedTickets } from '../../../lib/actions/admin/contacts';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Ticket = {
  id: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  status: string;
  priority: string;
  createdAt: string;
  resolvedAt: string | null;
};

type Props = {
  tickets: Array<{
    id: string;
    fromName: string;
    fromEmail: string;
    subject: string;
    body: string;
    status: string;
    priority: string;
    createdAt: string;
    resolvedAt: string | null;
  }>;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  urgentCount: number;
  bulk?: { followers: number; spam: number; done?: number };
};

type Toast = { message: string; type: 'success' | 'error' };

/* ------------------------------------------------------------------ */
/*  Shared styles                                                      */
/* ------------------------------------------------------------------ */

const LABEL_STYLE: React.CSSProperties = {
  fontSize: 10,
  fontFamily: 'JetBrains Mono, monospace',
  fontWeight: 600,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: 'var(--admin-muted, #6b6e7b)',
  marginBottom: 4,
};

/* ------------------------------------------------------------------ */
/*  Status filter tabs                                                 */
/* ------------------------------------------------------------------ */

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
];

/* ------------------------------------------------------------------ */
/*  Toast Component                                                    */
/* ------------------------------------------------------------------ */

function ToastNotification({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 10000,
        padding: '12px 20px',
        borderRadius: 4,
        fontSize: 13,
        fontWeight: 500,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        background:
          toast.type === 'success'
            ? 'rgba(39,174,96,0.15)'
            : 'rgba(192,57,43,0.15)',
        border: `1px solid ${
          toast.type === 'success'
            ? 'var(--admin-green, #27ae60)'
            : 'var(--admin-red, #c0392b)'
        }`,
        color:
          toast.type === 'success'
            ? 'var(--admin-green, #27ae60)'
            : 'var(--admin-red, #c0392b)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
      }}
    >
      <span>{toast.message}</span>
      <button
        onClick={onDismiss}
        style={{
          background: 'none',
          border: 'none',
          color: 'inherit',
          cursor: 'pointer',
          padding: 0,
          fontSize: 14,
          lineHeight: 1,
        }}
      >
        x
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function ContactsClient({
  tickets: initialTickets,
  openCount,
  inProgressCount,
  resolvedCount,
  urgentCount,
  bulk,
}: Props) {
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  /* -- Toast helper -- */
  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  /* -- Filter tickets -- */
  const filtered = useMemo(
    () => (statusFilter === 'all' ? tickets : tickets.filter((t) => t.status === statusFilter)),
    [tickets, statusFilter],
  );

  /* -- Status change -- */
  const handleStatusChange = useCallback(
    async (id: string, status: string) => {
      setLoading(true);
      const result = await updateTicket(id, { status });
      setLoading(false);
      if (result.success) {
        setTickets((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status,
                  resolvedAt: status === 'resolved' ? new Date().toISOString() : t.resolvedAt,
                }
              : t,
          ),
        );
        setSelected((s) =>
          s && s.id === id
            ? {
                ...s,
                status,
                resolvedAt: status === 'resolved' ? new Date().toISOString() : s.resolvedAt,
              }
            : s,
        );
        showToast(`Ticket marked as ${status.replace(/_/g, ' ')}`, 'success');
      } else {
        showToast(result.error ?? 'Failed to update ticket', 'error');
      }
    },
    [showToast],
  );

  /* -- Bulk tools -- */
  const [bulkLeft, setBulkLeft] = useState({ followers: bulk?.followers ?? 0, spam: bulk?.spam ?? 0, done: bulk?.done ?? 0 });
  const BTN: React.CSSProperties = {
    padding: '8px 14px',
    fontSize: 12,
    fontWeight: 600,
    background: 'var(--admin-surface-2, #1f2128)',
    color: 'var(--fg, #e2e4ea)',
    border: '1px solid var(--admin-border, #2a2b33)',
    borderRadius: 4,
    fontFamily: 'inherit',
  };
  const handleReplyAll = useCallback(async () => {
    if (!window.confirm(`Email the "we don't sell followers" reply to ${bulkLeft.followers} people and mark their tickets resolved?`)) return;
    setLoading(true);
    const r = await replyAllFollowerTickets();
    setLoading(false);
    if ('error' in r && r.error) return showToast(r.error, 'error');
    showToast(`Sent ${'sent' in r ? r.sent : 0} replies${'failed' in r && r.failed ? `, ${r.failed} failed` : ''}. Refresh to see them resolved.`, 'success');
    setBulkLeft((b) => ({ ...b, followers: 0 }));
  }, [bulkLeft.followers, showToast]);
  const handleCloseSpam = useCallback(async () => {
    setLoading(true);
    const r = await closeSpamTickets();
    setLoading(false);
    showToast(`Closed ${'closed' in r ? r.closed : 0} spam tickets. Refresh to update the list.`, 'success');
    setBulkLeft((b) => ({ ...b, spam: 0 }));
  }, [showToast]);
  const handleDeleteDone = useCallback(async () => {
    if (!window.confirm(`Permanently delete ${bulkLeft.done} resolved and closed tickets? This can't be undone.`)) return;
    setLoading(true);
    const r = await deleteDoneTickets();
    setLoading(false);
    if ('error' in r && r.error) return showToast(r.error, 'error');
    setTickets((prev) => prev.filter((t) => t.status !== 'resolved' && t.status !== 'closed'));
    showToast(`Deleted ${'deleted' in r ? r.deleted : 0} tickets.`, 'success');
    setBulkLeft((b) => ({ ...b, done: 0 }));
  }, [bulkLeft.done, showToast]);
  const handleDeleteFlagged = useCallback(async () => {
    const n = bulkLeft.followers + bulkLeft.spam;
    if (!window.confirm(`Permanently delete ${n} open tickets that ask for followers or are spam, without replying? This can't be undone.`)) return;
    setLoading(true);
    const r = await deleteFlaggedTickets();
    setLoading(false);
    if ('error' in r && r.error) return showToast(r.error, 'error');
    showToast(`Deleted ${'deleted' in r ? r.deleted : 0} tickets. Refresh to update the list.`, 'success');
    setBulkLeft((b) => ({ ...b, followers: 0, spam: 0 }));
  }, [bulkLeft.followers, bulkLeft.spam, showToast]);
  const handleFollowerReply = useCallback(async (id: string) => {
    setLoading(true);
    const r = await sendFollowerReply(id);
    setLoading(false);
    if ('error' in r && r.error) return showToast(r.error, 'error');
    setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'resolved', resolvedAt: new Date().toISOString() } : t)));
    setSelected((s) => (s && s.id === id ? { ...s, status: 'resolved', resolvedAt: new Date().toISOString() } : s));
    showToast('Reply sent and ticket resolved', 'success');
  }, [showToast]);

  /* -- Delete ticket -- */
  const handleDelete = useCallback(
    async (id: string) => {
      setLoading(true);
      const result = await deleteTicket(id);
      setLoading(false);
      if (result.success) {
        setTickets((prev) => prev.filter((t) => t.id !== id));
        setSelected(null);
        showToast('Ticket deleted', 'success');
      } else {
        showToast(result.error ?? 'Failed to delete ticket', 'error');
      }
    },
    [showToast],
  );

  /* -- Table columns -- */
  const columns: AdminColumn<Ticket>[] = [
    {
      key: 'from',
      header: 'From',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 500, fontSize: 13, color: 'var(--fg, #e2e4ea)' }}>
            {row.fromName}
          </div>
          <div
            style={{
              fontSize: 11,
              color: 'var(--admin-muted, #6b6e7b)',
              fontFamily: 'JetBrains Mono, monospace',
            }}
          >
            {row.fromEmail}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      render: (row) => (
        <span style={{ fontSize: 13, color: 'var(--fg, #e2e4ea)' }}>{row.subject}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <AdminStatusBadge status={row.status} />,
      width: '100px',
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <AdminStatusBadge status={row.priority} />,
      width: '90px',
    },
    {
      key: 'created',
      header: 'Created',
      render: (row) => (
        <span
          style={{
            fontSize: 12,
            fontFamily: 'JetBrains Mono, monospace',
            color: 'var(--admin-muted, #6b6e7b)',
          }}
        >
          {new Date(row.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })}
        </span>
      ),
      width: '90px',
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSelected(row);
          }}
          style={{
            fontSize: 11,
            padding: '4px 10px',
            background: 'var(--admin-surface-2, #1f2128)',
            color: 'var(--fg, #e2e4ea)',
            border: '1px solid var(--admin-border, #2a2b33)',
            borderRadius: 3,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          View
        </button>
      ),
      width: '70px',
    },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1
          style={{
            margin: 0,
            fontSize: 28,
            fontFamily: 'Fraunces, serif',
            fontWeight: 700,
            color: 'var(--fg, #e2e4ea)',
            letterSpacing: '-0.02em',
          }}
        >
          Support Tickets
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--admin-muted, #6b6e7b)' }}>
          Contact and support management
        </p>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <AdminStatCard label="Open" value={openCount.toString()} icon="&#9633;" accent="amber" />
        <AdminStatCard
          label="In Progress"
          value={inProgressCount.toString()}
          icon="&#9654;"
          accent="default"
        />
        <AdminStatCard
          label="Resolved"
          value={resolvedCount.toString()}
          icon="&#10003;"
          accent="green"
        />
        <AdminStatCard label="Urgent" value={urgentCount.toString()} icon="&#9873;" accent="red" />
      </div>

      {/* Bulk tools for the old Custom Plan inbox */}
      {(bulkLeft.followers > 0 || bulkLeft.spam > 0 || bulkLeft.done > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20, padding: '14px 16px', border: '1px solid var(--admin-border, #2a2b33)', borderRadius: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--fg, #e2e4ea)', flex: '1 1 260px' }}>
            {bulkLeft.followers > 0 && <>{bulkLeft.followers} open tickets ask us to sell followers, likes or views. </>}
            {bulkLeft.spam > 0 && <>{bulkLeft.spam} look like bot spam. </>}
            {bulkLeft.done > 0 && <>{bulkLeft.done} are resolved or closed.</>}
          </span>
          {bulkLeft.followers > 0 && (
            <button onClick={handleReplyAll} disabled={loading} style={{ ...BTN, cursor: loading ? 'wait' : 'pointer' }}>
              Reply to all {bulkLeft.followers}
            </button>
          )}
          {bulkLeft.spam > 0 && (
            <button onClick={handleCloseSpam} disabled={loading} style={{ ...BTN, cursor: loading ? 'wait' : 'pointer' }}>
              Close {bulkLeft.spam} spam
            </button>
          )}
          {bulkLeft.followers + bulkLeft.spam > 0 && (
            <button onClick={handleDeleteFlagged} disabled={loading} style={{ ...BTN, cursor: loading ? 'wait' : 'pointer' }}>
              Delete {bulkLeft.followers + bulkLeft.spam} follower and spam
            </button>
          )}
          {bulkLeft.done > 0 && (
            <button onClick={handleDeleteDone} disabled={loading} style={{ ...BTN, cursor: loading ? 'wait' : 'pointer' }}>
              Delete {bulkLeft.done} resolved and closed
            </button>
          )}
        </div>
      )}

      {/* Status Filter Tabs */}
      <AdminTabs tabs={STATUS_TABS} active={statusFilter} onChange={setStatusFilter} />

      {/* Tickets Table */}
      <AdminTable
        columns={columns}
        data={filtered}
        onRowClick={setSelected}
        emptyMessage="No support tickets"
      />

      {/* Ticket Detail Modal */}
      {selected && (
        <AdminModal title="Ticket Details" onClose={() => setSelected(null)} wide>
          <div>
            {/* From */}
            <div style={{ marginBottom: 16 }}>
              <div style={LABEL_STYLE}>From</div>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg, #e2e4ea)' }}>
                {selected.fromName}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--admin-muted, #6b6e7b)',
                  fontFamily: 'JetBrains Mono, monospace',
                  marginTop: 2,
                }}
              >
                {selected.fromEmail}
              </div>
            </div>

            {/* Subject */}
            <div style={{ marginBottom: 16 }}>
              <div style={LABEL_STYLE}>Subject</div>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg, #e2e4ea)' }}>
                {selected.subject}
              </div>
            </div>

            {/* Body */}
            <div style={{ marginBottom: 16 }}>
              <div style={LABEL_STYLE}>Message</div>
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--fg, #e2e4ea)',
                  lineHeight: 1.6,
                  padding: 16,
                  background: 'var(--admin-surface-2, #1f2128)',
                  borderRadius: 4,
                  border: '1px solid var(--admin-border, #2a2b33)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {selected.body}
              </div>
            </div>

            {/* Status + Priority badges */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <AdminStatusBadge status={selected.status} />
              <AdminStatusBadge status={selected.priority} />
            </div>

            {/* Timestamps */}
            <div
              style={{
                display: 'flex',
                gap: 24,
                fontSize: 12,
                color: 'var(--admin-muted, #6b6e7b)',
                fontFamily: 'JetBrains Mono, monospace',
                marginBottom: 16,
              }}
            >
              <span>
                Created:{' '}
                {new Date(selected.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
              {selected.resolvedAt && (
                <span>
                  Resolved:{' '}
                  {new Date(selected.resolvedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            {/* Action buttons */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                borderTop: '1px solid var(--admin-border, #2a2b33)',
                paddingTop: 16,
              }}
            >
              {selected.status !== 'resolved' && selected.status !== 'closed' && (
                <button
                  onClick={() => handleFollowerReply(selected.id)}
                  disabled={loading}
                  title="Emails our standard reply: we don't sell followers, here's what we do instead"
                  style={{
                    padding: '7px 16px',
                    fontSize: 12,
                    fontWeight: 500,
                    background: 'var(--admin-surface-2, #1f2128)',
                    color: 'var(--fg, #e2e4ea)',
                    border: '1px solid var(--admin-border, #2a2b33)',
                    borderRadius: 4,
                    cursor: loading ? 'wait' : 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Send followers reply
                </button>
              )}
              {selected.status !== 'in_progress' && selected.status !== 'resolved' && (
                <button
                  onClick={() => handleStatusChange(selected.id, 'in_progress')}
                  disabled={loading}
                  style={{
                    padding: '7px 16px',
                    fontSize: 12,
                    fontWeight: 500,
                    background: 'var(--admin-surface-2, #1f2128)',
                    color: 'var(--fg, #e2e4ea)',
                    border: '1px solid var(--admin-border, #2a2b33)',
                    borderRadius: 4,
                    cursor: loading ? 'wait' : 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Mark In Progress
                </button>
              )}
              {selected.status !== 'resolved' && (
                <button
                  onClick={() => handleStatusChange(selected.id, 'resolved')}
                  disabled={loading}
                  style={{
                    padding: '7px 16px',
                    fontSize: 12,
                    fontWeight: 500,
                    background: 'var(--admin-green, #27ae60)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    cursor: loading ? 'wait' : 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Resolve
                </button>
              )}
              {selected.status !== 'closed' && (
                <button
                  onClick={() => handleStatusChange(selected.id, 'closed')}
                  disabled={loading}
                  style={{
                    padding: '7px 16px',
                    fontSize: 12,
                    fontWeight: 500,
                    background: 'var(--admin-surface-2, #1f2128)',
                    color: 'var(--admin-muted, #6b6e7b)',
                    border: '1px solid var(--admin-border, #2a2b33)',
                    borderRadius: 4,
                    cursor: loading ? 'wait' : 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Close
                </button>
              )}
              <button
                onClick={() => handleDelete(selected.id)}
                disabled={loading}
                style={{
                  padding: '7px 16px',
                  fontSize: 12,
                  fontWeight: 500,
                  background: 'transparent',
                  color: 'var(--admin-red, #c0392b)',
                  border: '1px solid var(--admin-red, #c0392b)',
                  borderRadius: 4,
                  cursor: loading ? 'wait' : 'pointer',
                  marginLeft: 'auto',
                  fontFamily: 'inherit',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Toast */}
      {toast && <ToastNotification toast={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
