// admin/pages/System.jsx
// -----------------------------------------------------------------------------
// Two small system screens:
//   RecycleBin     /admin/trash          everything "deleted" from the panel waits
//                                        here: restore, or delete forever (Super Admin)
//                  GET /trash?type=  POST /trash/:type/:id/restore
//                  DELETE /trash/:type/:id   DELETE /trash/:type (empty that type)
//   Notifications  /admin/notifications  new orders, quote requests, enquiries,
//                                        low stock … (the bell shows the latest)
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Button, Card, Empty, ErrorNote, PageHead, Skeleton, Tabs, useConfirm, useToast } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { ago, dateTime } from '../../lib/format.js';

export function RecycleBin() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [type, setType] = useState('');
  const { data, error, reload } = useApi(`/trash${type ? `?type=${type}` : ''}`);
  const cur = data?.type;

  const restore = async (it) => {
    try { await adminApi(`/trash/${cur}/${it.id}/restore`, { method: 'POST' }); toast(`Restored “${it.name}”`); reload(); } catch (e) { toast.error(e.message); }
  };
  const purge = async (it) => {
    if (!(await confirm({ title: `Delete “${it.name}” forever?`, text: 'This cannot be undone.', confirmLabel: 'Delete forever' }))) return;
    try { await adminApi(`/trash/${cur}/${it.id}`, { method: 'DELETE' }); toast('Deleted forever'); reload(); } catch (e) { toast.error(e.message); }
  };
  const empty = async () => {
    if (!(await confirm({ title: `Empty “${data.types[cur].label}” in the bin?`, text: `${data.items.length} item(s) will be deleted forever. This cannot be undone.`, confirmLabel: 'Empty' }))) return;
    try { const r = await adminApi(`/trash/${cur}`, { method: 'DELETE' }); toast(`${r.deleted} deleted forever`); reload(); } catch (e) { toast.error(e.message); }
  };

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  return (
    <>
      <PageHead title="Recycle bin" sub="Nothing deleted in the panel is lost straight away. Restore it here, or delete it forever."
        actions={data?.canPurge && data.items.length > 0 && <Button tone="danger-ghost" icon="trash" onClick={empty}>Empty this list</Button>} />
      {!data ? <Skeleton h={300} r={20} /> : (
        <Card pad={false}>
          <div className="a-toolbar">
            <Tabs value={cur} onChange={setType} items={Object.entries(data.types).filter(([k, t]) => t.count || k === cur).map(([value, t]) => ({ value, label: t.label, count: t.count }))} />
            <span className="a-muted a-small a-toolbar__count">{data.total} in the bin</span>
          </div>
          {!data.items.length ? <Empty icon="restore" title="The bin is empty" text="Deleted products, coupons, banners, pages and more appear here." /> : (
            <table className="a-table">
              <thead><tr><th>Item</th><th>Deleted</th><th className="r" /></tr></thead>
              <tbody>
                {data.items.map((it) => (
                  <tr key={it.id}>
                    <td><b>{it.name}</b><small>{it.sub}</small></td>
                    <td title={dateTime(it.deletedAt)}>{ago(it.deletedAt)}</td>
                    <td className="r">
                      <div className="a-rowactions">
                        {can('trash.restore') && <Button size="sm" icon="restore" onClick={() => restore(it)}>Restore</Button>}
                        {data.canPurge && <Button size="sm" tone="danger-ghost" onClick={() => purge(it)}>Delete forever</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </>
  );
}

const TYPE_ICON = { order: 'orders', quotation: 'quote', enquiry: 'enquiries', stock: 'box', review: 'reviews', info: 'bell' };
export const notifIcon = (t) => TYPE_ICON[t] || 'bell';

export function Notifications() {
  const toast = useToast();
  const [only, setOnly] = useState('');
  const { data, error, reload } = useApi(`/notifications?limit=100${only ? '&unread=1' : ''}`);
  const readAll = async () => {
    try { await adminApi('/notifications/read-all', { method: 'POST' }); toast('All marked as read'); reload(); window.dispatchEvent(new Event('prk-notif')); } catch (e) { toast.error(e.message); }
  };
  const read = (n) => { if (!n.read) adminApi(`/notifications/${n.id}/read`, { method: 'POST' }).then(() => window.dispatchEvent(new Event('prk-notif'))).catch(() => {}); };
  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  return (
    <>
      <PageHead title="Notifications" sub="New orders, quote requests, enquiries and stock alerts for your role." actions={data?.unread > 0 && <Button icon="check" onClick={readAll}>Mark all read</Button>} />
      <Card pad={false}>
        <div className="a-toolbar"><Tabs value={only} onChange={setOnly} items={[{ value: '', label: 'All' }, { value: '1', label: 'Unread', count: data?.unread }]} /></div>
        {!data ? <Skeleton h={200} /> : !data.items.length ? <Empty icon="bell" title="You’re all caught up" text="New activity on the store shows up here." /> : (
          <ul className="a-feed">
            {data.items.map((n) => (
              <li key={n.id} className={n.read ? '' : 'is-unread'}>
                <span className="a-feed__icon"><Icon name={notifIcon(n.type)} size={16} /></span>
                <div><b>{n.title}</b>{n.body && <small>{n.body}</small>}</div>
                <small title={dateTime(n.createdAt)}>{ago(n.createdAt)}</small>
                {n.link && <Link className="a-link" to={n.link} onClick={() => read(n)}>Open <Icon name="chevron" size={13} /></Link>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
