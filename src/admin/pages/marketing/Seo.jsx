// admin/pages/Seo.jsx
// -----------------------------------------------------------------------------
// Marketing & SEO > SEO Engine, SEO Health, SEO Pages (SEO Settings is in
// Settings.jsx). Data from /api/admin/seo/*:
//
//   Engine   GET /seo/dashboard   overall score, product / blog averages, open
//                                 issues (missing titles, alt text, duplicates,
//                                 noindex), worst pages with a link to fix them
//   Health   GET /seo/health, POST /seo/health/scan   fetches the live homepage,
//                                 robots.txt and sitemap.xml (+ PageSpeed with a key)
//   Pages    GET /seo/pages, PATCH /seo/pages/:id      SEO of fixed pages
//                                 (home, shop, contact …) that have no editor
// Scores use the same rules as the SEO panel in every editor (lib/seo.js).
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, Modal, PageHead, Skeleton, useToast } from '../../components/ui.jsx';
import { SeoPanel } from '../../components/form.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { dateTime } from '../../lib/format.js';
import { scoreBand } from '../../../lib/seo.js';

const BAND_TONE = { good: 'ok', ok: 'warn', poor: 'bad' };
export const ScoreBadge = ({ n }) => <Badge tone={BAND_TONE[scoreBand(n)]} dot={false}>{n}</Badge>;
const Ring = ({ n, size = 'lg' }) => <span className={`a-ring a-ring--${size} a-ring--${scoreBand(n)}`} style={{ '--p': n }}><b>{n}</b></span>;

/* Issue groups shown on the dashboard, in the order of the demo panel. */
const ISSUES = [
  ['productTitles', 'Products without an SEO title'], ['productDescriptions', 'Products without a meta description'],
  ['blogTitles', 'Blog posts without an SEO title'], ['blogDescriptions', 'Blog posts without a meta description'],
  ['imageAlt', 'Images without alt text'], ['categoryMeta', 'Categories missing title or description'],
  ['pageMeta', 'CMS pages missing title or description'], ['noindex', 'Pages hidden from search (noindex)'],
  ['duplicateTitles', 'Duplicate titles'], ['duplicateDescriptions', 'Duplicate descriptions'], ['duplicateCanonicals', 'Duplicate canonical URLs'],
];

function AuditTable({ rows }) {
  if (!rows.length) return <p className="a-pad a-muted">Nothing here yet.</p>;
  return (
    <table className="a-table">
      <thead><tr><th>Page</th><th>Score</th><th>To fix</th><th className="r" /></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><b>{r.name}</b></td>
            <td><ScoreBadge n={r.score} /></td>
            <td className="a-muted a-small">{r.issues.slice(0, 2).join(' · ') || 'All checks pass'}</td>
            <td className="r"><Link className="a-link" to={r.editPath}>Fix <Icon name="chevron" size={13} /></Link></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SeoEngine() {
  const { data: d, error, reload, loading } = useApi('/seo/dashboard');
  const [openIssue, setOpenIssue] = useState(null);
  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  return (
    <>
      <PageHead title="SEO engine" sub="How well every product, post and page is set up for Google, and exactly what to fix."
        actions={<><Button icon="refresh" loading={loading} onClick={reload}>Re-check</Button><Link className="a-btn a-btn--ghost" to="/admin/seo/settings"><Icon name="settings" size={16} /><span>SEO settings</span></Link></>} />
      {!d ? <Skeleton h={300} r={20} /> : (
        <>
          <div className="a-seohero">
            <div className="a-seohero__main">
              <Ring n={d.overall} />
              <div>
                <p className="a-label">Overall SEO score</p>
                <h2>{d.overall >= 80 ? 'In good shape.' : d.overall >= 50 ? 'Getting there.' : 'Needs attention.'}</h2>
                <p className="a-muted">{d.openIssues} open issue{d.openIssues === 1 ? '' : 's'} across {d.counts.products} products, {d.counts.posts} posts, {d.counts.pages + d.counts.fixed} pages and {d.counts.categories} categories.</p>
              </div>
            </div>
            <div className="a-kpis a-kpis--3">
              <div className="a-kpi"><span className="a-kpi__label">Products</span><div className="a-kpi__value">{d.productAvg}</div><small>average score</small></div>
              <div className="a-kpi"><span className="a-kpi__label">Blog</span><div className="a-kpi__value">{d.blogAvg}</div><small>average score</small></div>
              <div className="a-kpi"><span className="a-kpi__label">Issue health</span><div className="a-kpi__value">{d.issueHealth}</div><small>fewer issues, higher score</small></div>
            </div>
          </div>
          <Card title="Issues" sub="Click a row to see which pages it affects." pad={false}>
            <ul className="a-issues">
              {ISSUES.map(([k, label]) => {
                const n = d.issues[k]?.length || 0;
                return (
                  <li key={k}>
                    <button type="button" disabled={!n} onClick={() => setOpenIssue([k, label])}>
                      <Icon name={n ? 'alert' : 'check'} size={16} className={n ? 'a-text-warn' : 'a-text-ok'} />
                      <span>{label}</span>
                      <b>{n}</b>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
          <div className="a-grid a-grid--2">
            <Card title="Products to improve" sub="Lowest scores first." pad={false}><AuditTable rows={d.productAudit} /></Card>
            <Card title="Blog posts to improve" pad={false}><AuditTable rows={d.blogAudit} /></Card>
          </div>
          <Card title="Pages & categories to improve" pad={false}><AuditTable rows={d.pageAudit} /></Card>
        </>
      )}
      <Modal open={!!openIssue} onClose={() => setOpenIssue(null)} title={openIssue?.[1]}>
        {openIssue && (
          <ul className="a-linklist">
            {d.issues[openIssue[0]].map((it, i) => (it.items
              ? <li key={i}><p className="a-small a-muted">“{it.value}”</p>{it.items.map((x) => <Link key={x.id} to={x.editPath} onClick={() => setOpenIssue(null)}>{x.name} <small>{x.kind}</small></Link>)}</li>
              : <li key={it.id}><Link to={it.editPath} onClick={() => setOpenIssue(null)}>{it.name} <small>{it.kind}</small></Link></li>))}
          </ul>
        )}
      </Modal>
    </>
  );
}

export function SeoHealth() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const { data, error, reload, setData } = useApi('/seo/health');
  const [busy, setBusy] = useState(false);
  const scan = async () => {
    setBusy(true);
    try { const d = await adminApi('/seo/health/scan', { method: 'POST' }); setData(d); toast(`Scan done: ${d.scan.score}%`); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  const s = data?.scan;
  return (
    <>
      <PageHead title="Website health" sub="Fetches your live homepage, robots.txt and sitemap the way Google does, and checks the basics."
        actions={can('seo.manage') && <Button tone="primary" icon="pulse" loading={busy} onClick={scan}>{s ? 'Scan again' : 'Run first scan'}</Button>} />
      {!data ? <Skeleton h={260} r={20} /> : !s ? (
        <Card><Empty icon="pulse" title="No scan yet" text="Set the public website address in Settings › General, then run a scan. It takes a few seconds." /></Card>
      ) : (
        <>
          <div className="a-seohero">
            <div className="a-seohero__main">
              <Ring n={s.score} />
              <div>
                <p className="a-label">Last scan</p>
                <h2>{s.checks.filter((c) => c.ok).length} of {s.checks.length} checks pass</h2>
                <p className="a-muted">{s.url} · {dateTime(s.at)}</p>
              </div>
            </div>
            {s.pagespeed ? (
              <div className="a-kpis">
                {['mobile', 'desktop'].flatMap((k) => (s.pagespeed[k]?.error
                  ? [<div key={k} className="a-kpi"><span className="a-kpi__label">{k}</span><small className="a-text-bad">{s.pagespeed[k].error}</small></div>]
                  : [<div key={`${k}p`} className="a-kpi"><span className="a-kpi__label">{k} speed</span><div className="a-kpi__value">{s.pagespeed[k]?.performance}</div><small>LCP {s.pagespeed[k]?.lcp}</small></div>,
                     <div key={`${k}s`} className="a-kpi"><span className="a-kpi__label">{k} SEO</span><div className="a-kpi__value">{s.pagespeed[k]?.seo}</div><small>Lighthouse</small></div>]))}
              </div>
            ) : <p className="a-muted a-small">{data.pagespeedKey ? 'PageSpeed needs an https:// address.' : 'Add a PageSpeed Insights key in Credentials & SMTP to also measure speed.'}</p>}
          </div>
          <Card title="Checks" pad={false}>
            <ul className="a-issues">
              {s.checks.map((c) => (
                <li key={c.label}><div className="a-issues__row"><Icon name={c.ok ? 'check' : 'alert'} size={16} className={c.ok ? 'a-text-ok' : 'a-text-bad'} /><span>{c.label}</span><small>{c.detail}</small></div></li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}

export function SeoPages() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const { data, error, reload } = useApi('/seo/pages');
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await adminApi(`/seo/pages/${edit.id}`, { method: 'PATCH', body: { seo: edit.seo } }); toast('SEO saved'); setEdit(null); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  return (
    <>
      <PageHead title="SEO pages" sub="Titles and descriptions for built-in pages: home, shop, contact, journal …" />
      <Card pad={false}>
        {!data ? <Skeleton h={240} /> : (
          <table className="a-table a-table--hover">
            <thead><tr><th>Page</th><th>Address</th><th>Title</th><th>Score</th></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} onClick={() => setEdit(structuredClone(p))}>
                  <td><b>{p.name}</b></td>
                  <td className="a-mono">{p.path}</td>
                  <td className="a-muted a-small a-clip">{p.seo?.title || 'Automatic'}</td>
                  <td><ScoreBadge n={p.score} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `SEO · ${edit.name}` : ''} wide
        footer={can('seo.manage') && <><Button onClick={() => setEdit(null)}>Cancel</Button><Button tone="primary" loading={busy} onClick={save}>Save</Button></>}>
        {edit && <SeoPanel value={edit.seo} onChange={(seo) => setEdit({ ...edit, seo })} path={edit.path} fallback={{ title: edit.name }} disabled={!can('seo.manage')} />}
      </Modal>
    </>
  );
}
