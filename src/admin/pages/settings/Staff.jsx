// admin/pages/Staff.jsx
// -----------------------------------------------------------------------------
// Staff accounts: add, change role, block / unblock, reset password, delete.
// Safety rules are enforced by the server (no self-block, last Super Admin...).
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, Button, Card, ErrorNote, Field, Modal, PageHead, TableSkeleton, Toggle, useConfirm, useToast } from '../../components/ui.jsx';
import { ago, date } from '../../lib/format.js';
import { clean } from '../../../lib/validate.js'; // phone: digits only, max 10

const BLANK = { name: '', email: '', phone: '', designation: '', role: '', password: '', active: true };

export default function Staff() {
  const { data, loading, error, reload } = useApi('/staff');
  const { can, staff: me } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: roleData } = useApi(can('roles.view') ? '/roles' : null);
  const roles = roleData?.items ?? [];
  const [edit, setEdit] = useState(null);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const roleOptions = roles.length ? roles.filter((r) => r.key !== 'super_admin' || me.role === 'super_admin')
    : [{ key: 'admin', name: 'Admin' }, { key: 'order_manager', name: 'Order Manager' }, { key: 'catalog_manager', name: 'Catalogue Manager' }, { key: 'support', name: 'Support' }, { key: 'viewer', name: 'Viewer' }];

  const save = async () => {
    setBusy(true);
    setErrs({});
    try {
      const body = { ...edit };
      if (edit.id && !body.password) delete body.password;
      if (edit.id) await adminApi(`/staff/${edit.id}`, { method: 'PATCH', body });
      else await adminApi('/staff', { method: 'POST', body });
      toast(edit.id ? 'Staff member saved' : `${edit.name} can now sign in at /admin`);
      setEdit(null);
      reload();
    } catch (e) { setErrs(e.details || { _: e.message }); } finally { setBusy(false); }
  };
  const quick = async (s, body, msg) => {
    try { await adminApi(`/staff/${s.id}`, { method: 'PATCH', body }); toast(msg); reload(); } catch (e) { toast.error(e.message); }
  };
  const remove = async (s) => {
    if (!(await confirm({ title: `Delete ${s.name}?`, text: 'They can no longer sign in. Blocking keeps their history and can be undone; deleting cannot.', confirmLabel: 'Delete' }))) return;
    try { await adminApi(`/staff/${s.id}`, { method: 'DELETE' }); toast('Staff member deleted'); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHead title="Staff" sub="Who can sign in to this panel, and with which role."
        actions={can('staff.create') && <Button tone="primary" icon="plus" onClick={() => { setErrs({}); setEdit({ ...BLANK, role: roleOptions.find((r) => r.key === 'order_manager')?.key || roleOptions[0]?.key }); }}>Add staff</Button>} />
      <Card pad={false}>
        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={5} /> : data && (
          <table className="a-table">
            <thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th>Access</th><th className="r">Actions</th></tr></thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.id}>
                  <td><span className="a-cellimg"><Avatar name={s.name} /><span><b>{s.name}{s.isMe && <em className="a-you">you</em>}</b><small>{s.email}{s.designation ? ` · ${s.designation}` : ''}</small></span></span></td>
                  <td><Badge tone={s.role === 'super_admin' ? 'violet' : 'info'} dot={false}>{s.roleName}</Badge></td>
                  <td>{s.lastLoginAt ? ago(s.lastLoginAt) : 'Never'}<small>added {date(s.createdAt)}</small></td>
                  <td>{can('staff.update') && !s.isMe ? <Toggle checked={s.active} onChange={(on) => quick(s, { active: on }, on ? `${s.name} unblocked` : `${s.name} blocked and signed out`)} label={s.active ? 'Active' : 'Blocked'} /> : <Badge tone={s.active ? 'ok' : 'bad'}>{s.active ? 'Active' : 'Blocked'}</Badge>}</td>
                  <td className="r">
                    <span className="a-rowactions">
                      {can('staff.update') && <button type="button" className="a-iconbtn" onClick={() => { setErrs({}); setEdit({ ...s, password: '' }); }} aria-label="Edit"><Icon name="edit" /></button>}
                      {can('staff.delete') && !s.isMe && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(s)} aria-label="Delete"><Icon name="trash" /></button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.name}` : 'Add staff member'}
        footer={<><Button onClick={() => setEdit(null)}>Cancel</Button><Button tone="primary" loading={busy} onClick={save}>{edit?.id ? 'Save' : 'Create account'}</Button></>}>
        {edit && (
          <div className="a-form a-form--2">
            {errs._ && <p className="a-field__error a-span-2">{errs._}</p>}
            <Field label="Full name" error={errs.name}><input className="a-input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Email (used to sign in)" error={errs.email}><input className="a-input" type="email" value={edit.email} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Phone"><input className="a-input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile" value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: clean.phone(e.target.value) })} /></Field>
            <Field label="Designation" hint="Just a label, e.g. Warehouse lead"><input className="a-input" value={edit.designation || ''} onChange={(e) => setEdit({ ...edit, designation: e.target.value })} /></Field>
            <Field label="Role" error={errs.role} hint="Decides what they can see and do">
              <select className="a-input" value={edit.role} disabled={edit.isMe} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                {roleOptions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
              </select>
            </Field>
            <Field label={edit.id ? 'New password (leave empty to keep)' : 'Password (8+ characters)'} error={errs.password}>
              <input className="a-input" type="password" autoComplete="new-password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
            </Field>
            <p className="a-muted a-small a-span-2"><Icon name="lock" size={14} /> Share the password with them privately. They can change it from their profile menu.</p>
          </div>
        )}
      </Modal>
    </>
  );
}
