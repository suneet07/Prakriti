// admin/pages/Roles.jsx
// -----------------------------------------------------------------------------
// Roles & permissions (RBAC). Left: role cards. Right: the selected role's
// permission matrix, grouped by module, with "select all" per group and a
// search box. Save sends the ticked list. Super Admin is locked (always all).
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, ErrorNote, Field, Modal, PageHead, SearchInput, Skeleton, useConfirm, useToast } from '../../components/ui.jsx';

export default function Roles() {
  const { data, error, reload, setData } = useApi('/roles');
  const { can, refresh } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [selId, setSelId] = useState(null);
  const [perms, setPerms] = useState(new Set());
  const [desc, setDesc] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(null);

  const roles = data?.items ?? [];
  const groups = data?.groups ?? {};
  const sel = roles.find((r) => r.id === selId) || roles[0];
  const editable = can('roles.manage') && sel && !sel.locked;

  // When the selected role changes, load its permissions into the editor.
  useEffect(() => { if (sel) { setPerms(new Set(sel.permissions)); setDesc(sel.description); } }, [sel?.id, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = useMemo(() => Object.values(groups).reduce((n, g) => n + Object.keys(g.actions).length, 0), [groups]);
  const dirty = sel && (desc !== sel.description || perms.size !== sel.permissions.length || sel.permissions.some((p) => !perms.has(p)));

  const flip = (p, on) => setPerms((s) => { const n = new Set(s); if (on) n.add(p); else n.delete(p); return n; });
  const flipGroup = (mod, on) => setPerms((s) => { const n = new Set(s); Object.keys(groups[mod].actions).forEach((a) => (on ? n.add(`${mod}.${a}`) : n.delete(`${mod}.${a}`))); return n; });

  const save = async () => {
    setBusy(true);
    try {
      const d = await adminApi(`/roles/${sel.id}`, { method: 'PATCH', body: { permissions: [...perms], description: desc } });
      setData((old) => ({ ...old, items: old.items.map((r) => (r.id === sel.id ? d.role : r)) }));
      toast(`“${sel.name}” saved. Staff with this role get the change on their next click.`);
      refresh(); // in case it's my own role
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const create = async () => {
    setBusy(true);
    try {
      const d = await adminApi('/roles', { method: 'POST', body: { name: creating.name, description: creating.description, permissions: ['dashboard.view'] } });
      setData((old) => ({ ...old, items: [...old.items, d.role] }));
      setSelId(d.role.id);
      setCreating(null);
      toast('Role created. Now tick its permissions.');
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete role “${sel.name}”?`, text: 'Only possible when no staff member has it.', confirmLabel: 'Delete role' }))) return;
    try { await adminApi(`/roles/${sel.id}`, { method: 'DELETE' }); toast('Role deleted'); setSelId(null); reload(); } catch (e) { toast.error(e.message); }
  };

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;

  return (
    <>
      <PageHead title="Roles & permissions" sub="A role is a set of permissions. Every staff member has one role."
        actions={can('roles.manage') && <Button tone="primary" icon="plus" onClick={() => setCreating({ name: '', description: '' })}>New role</Button>} />

      {!data ? <Skeleton h={400} /> : (
        <div className="a-roles">
          <div className="a-roles__list">
            {roles.map((r) => (
              <button key={r.id} type="button" className={`a-rolecard${sel?.id === r.id ? ' is-on' : ''}`} onClick={() => setSelId(r.id)}>
                <span className="a-rolecard__top"><b>{r.name}</b>{r.locked ? <Icon name="lock" size={14} /> : r.system ? <Badge tone="muted" dot={false}>Built-in</Badge> : <Badge tone="violet" dot={false}>Custom</Badge>}</span>
                <small>{r.description || '—'}</small>
                <span className="a-rolecard__meta"><span>{r.permissions.length}/{total} permissions</span><span>{r.staffCount} staff</span></span>
                <span className="a-rolecard__bar"><i style={{ width: `${(r.permissions.length / total) * 100}%` }} /></span>
              </button>
            ))}
          </div>

          {sel && (
            <Card className="a-roles__edit" title={sel.name} sub={sel.locked ? 'Super Admin always has every permission. It can’t be edited, so the owner can never be locked out.' : `${perms.size} of ${total} permissions ticked`}
              action={editable && <>
                {!sel.system && <Button size="sm" tone="danger-ghost" icon="trash" onClick={remove}>Delete</Button>}
                <Button size="sm" onClick={() => setPerms(new Set(Object.entries(groups).flatMap(([m, g]) => Object.keys(g.actions).map((a) => `${m}.${a}`))))}>All</Button>
                <Button size="sm" onClick={() => setPerms(new Set())}>None</Button>
                <Button size="sm" tone="primary" icon="check" loading={busy} disabled={!dirty} onClick={save}>Save</Button>
              </>}>
              {editable && <Field label="Description"><input className="a-input" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} /></Field>}
              <div className="a-toolbar a-toolbar--bare"><SearchInput value={q} onChange={setQ} placeholder="Find a permission…" /></div>
              <div className="a-perms">
                {Object.entries(groups).map(([mod, g]) => {
                  const acts = Object.entries(g.actions).filter(([a, d]) => !q || `${g.label} ${a} ${d}`.toLowerCase().includes(q.toLowerCase()));
                  if (!acts.length) return null;
                  const on = Object.keys(g.actions).filter((a) => perms.has(`${mod}.${a}`)).length;
                  const all = Object.keys(g.actions).length;
                  return (
                    <section key={mod} className="a-perms__group">
                      <header>
                        <b>{g.label}</b><small>{on} of {all}</small>
                        {editable && <button type="button" className="a-link" onClick={() => flipGroup(mod, on < all)}>{on < all ? 'Select all' : 'Clear'}</button>}
                      </header>
                      <div className="a-perms__items">
                        {acts.map(([a, d]) => {
                          const key = `${mod}.${a}`;
                          return (
                            <label key={key} className={`a-perm${perms.has(key) ? ' is-on' : ''}${!editable ? ' is-ro' : ''}`}>
                              <input type="checkbox" checked={perms.has(key)} disabled={!editable} onChange={(e) => flip(key, e.target.checked)} />
                              <span className="a-perm__box"><Icon name="check" size={12} strokeWidth={2.6} /></span>
                              <span><b>{a.replace('_', ' ')}</b><small>{d}</small></span>
                            </label>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      <Modal open={!!creating} onClose={() => setCreating(null)} title="New role"
        footer={<><Button onClick={() => setCreating(null)}>Cancel</Button><Button tone="primary" loading={busy} onClick={create} disabled={(creating?.name || '').trim().length < 3}>Create</Button></>}>
        {creating && (
          <div className="a-form">
            <Field label="Role name" hint="e.g. Marketing Team, Warehouse"><input className="a-input" value={creating.name} onChange={(e) => setCreating({ ...creating, name: e.target.value })} maxLength={40} /></Field>
            <Field label="What is it for?"><input className="a-input" value={creating.description} onChange={(e) => setCreating({ ...creating, description: e.target.value })} maxLength={200} /></Field>
          </div>
        )}
      </Modal>
    </>
  );
}
