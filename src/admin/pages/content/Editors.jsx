// admin/pages/Editors.jsx
// -----------------------------------------------------------------------------
// Full-page editors for long content:
//   /admin/blog/new, /admin/blog/:id    blog post  (/api/admin/blog/posts)
//   /admin/pages/new, /admin/pages/:id  CMS page   (/api/admin/pages)
//
// Layout like a writing tool: big title, rich text body, SEO panel below;
// publishing controls, image, categories and tags in the right column.
// Saving is AJAX; "Save" stays on the page so you can keep writing.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Button, Card, ErrorNote, Field, PageHead, Skeleton, useConfirm, useToast } from '../../components/ui.jsx';
import { Input, RichText, SeoPanel, TagsInput, Upload } from '../../components/form.jsx';
import { adminApi } from '../../lib/adminApi.js';
import { useApi } from '../../hooks/useApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { textOf } from '../../lib/text.js';

function useDoc(endpoint, id, blank) {
  const isNew = !id || id === 'new';
  const [doc, setDoc] = useState(isNew ? blank : null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isNew) { setDoc(blank); return; }
    adminApi(`${endpoint}/${id}`).then((d) => setDoc(d.item)).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, id]);
  return { doc, setDoc, error, isNew };
}

function Editor({ kind }) {
  const blog = kind === 'blog';
  const endpoint = blog ? '/blog/posts' : '/pages';
  const base = blog ? '/admin/blog' : '/admin/pages';
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAdminAuth();
  const mayEdit = can(blog ? 'blog.manage' : 'content.manage');
  const blank = blog
    ? { title: '', slug: '', excerpt: '', content: '', status: 'draft', publishedAt: null, categories: [], tags: [], image: '', imageAlt: '', author: '', seo: {} }
    : { title: '', slug: '', intro: '', content: '', status: 'active', sortOrder: 0, seo: {} };
  const { doc, setDoc, error, isNew } = useDoc(endpoint, id, blank);
  const cats = useApi(blog ? '/blog/categories?limit=100' : null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const set = (patch) => { setDoc((d) => ({ ...d, ...patch })); setDirty(true); };

  // Warn before leaving with unsaved changes (tab close / reload).
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const save = async (status) => {
    setBusy(true);
    try {
      const body = { ...doc, ...(status ? { status } : {}) };
      const r = isNew ? await adminApi(endpoint, { method: 'POST', body }) : await adminApi(`${endpoint}/${doc.id}`, { method: 'PATCH', body });
      setDoc(r.item);
      setDirty(false);
      toast(status === 'published' ? 'Published' : 'Saved');
      if (isNew) navigate(`${base}/${r.item.id}`, { replace: true });
    } catch (ex) { toast.error(ex.message); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Move to the recycle bin?', text: 'It disappears from the store at once. You can restore it later.', confirmLabel: 'Move to bin' }))) return;
    try { await adminApi(`${endpoint}/${doc.id}`, { method: 'DELETE' }); toast('Moved to the recycle bin'); navigate(base); } catch (ex) { toast.error(ex.message); }
  };

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!doc) return <div className="a-stack"><Skeleton h={40} w="40%" /><Skeleton h={420} /></div>;

  const publicPath = blog ? `/journal/${doc.slug || 'new-post'}` : `/pages/${doc.slug || 'new-page'}`;
  const words = textOf(doc.content).split(/\s+/).filter(Boolean).length;

  return (
    <div className="a-editor">
      <PageHead
        back={<Link className="a-back" to={base}><Icon name="back" size={14} />{blog ? 'Blog posts' : 'CMS pages'}</Link>}
        title={isNew ? (blog ? 'New post' : 'New page') : doc.title || 'Untitled'}
        sub={`${words} words · about ${Math.max(1, Math.round(words / 200))} min read${dirty ? ' · unsaved changes' : ''}`}
        actions={mayEdit && (
          <>
            {!isNew && <a className="a-btn a-btn--ghost" href={publicPath} target="_blank" rel="noreferrer"><Icon name="external" size={16} /><span>View</span></a>}
            {!isNew && <Button tone="danger-ghost" icon="trash" onClick={remove} aria-label="Move to recycle bin" />}
            <Button loading={busy} onClick={() => save()}>Save</Button>
            {blog && doc.status !== 'published' && <Button tone="primary" loading={busy} onClick={() => save('published')}>Publish</Button>}
            {!blog && <Button tone="primary" loading={busy} onClick={() => save()}>{isNew ? 'Create page' : 'Save page'}</Button>}
          </>
        )}
      />
      <div className="a-grid a-grid--detail">
        <div className="a-stack">
          <Card>
            <input className="a-editor__title" value={doc.title} placeholder={blog ? 'Post title' : 'Page title'} onChange={(e) => set({ title: e.target.value })} disabled={!mayEdit} />
            <div className="a-editor__slug"><span>{window.location.host}{blog ? '/journal/' : '/pages/'}</span><input value={doc.slug} placeholder="made-from-the-title" onChange={(e) => set({ slug: e.target.value })} disabled={!mayEdit} /></div>
            <Field label={blog ? 'Excerpt' : 'Intro'} hint={blog ? 'Shown on the journal list and in search results when no meta description is set.' : 'One or two lines under the page title.'}>
              <textarea className="a-input" rows={2} value={(blog ? doc.excerpt : doc.intro) || ''} onChange={(e) => set(blog ? { excerpt: e.target.value } : { intro: e.target.value })} disabled={!mayEdit} />
            </Field>
            <div className="a-mt"><RichText value={doc.content} onChange={(content) => set({ content })} minHeight={380} disabled={!mayEdit} /></div>
          </Card>
          <Card title="Search & social" sub="How this page looks on Google, WhatsApp and social media.">
            <SeoPanel value={doc.seo} onChange={(seo) => set({ seo })} path={publicPath} fallback={{ title: doc.title, description: (blog ? doc.excerpt : doc.intro) || textOf(doc.content).slice(0, 160), image: doc.image }} disabled={!mayEdit} />
          </Card>
        </div>
        <div className="a-stack a-editor__side">
          <Card title="Publishing">
            <div className="a-form">
              <Field label="Status">
                <Input f={{ type: 'select', options: blog ? [['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']] : [['active', 'Live'], ['draft', 'Draft'], ['inactive', 'Hidden']] }} value={doc.status} onChange={(status) => set({ status })} disabled={!mayEdit} />
              </Field>
              {blog && <Field label="Publish date" hint="A future date schedules the post."><Input f={{ type: 'datetime' }} value={doc.publishedAt} onChange={(publishedAt) => set({ publishedAt })} disabled={!mayEdit} /></Field>}
              {blog && <Field label="Author"><input className="a-input" value={doc.author || ''} onChange={(e) => set({ author: e.target.value })} disabled={!mayEdit} /></Field>}
              {!blog && <Field label="Sort order"><Input f={{ type: 'number' }} value={doc.sortOrder} onChange={(sortOrder) => set({ sortOrder })} disabled={!mayEdit} /></Field>}
            </div>
          </Card>
          {blog && (
            <Card title="Featured image">
              <Upload value={doc.image} onChange={(image) => set({ image })} disabled={!mayEdit} />
              <Field label="Alt text" className="a-mt"><input className="a-input" value={doc.imageAlt || ''} onChange={(e) => set({ imageAlt: e.target.value })} disabled={!mayEdit} /></Field>
            </Card>
          )}
          {blog && (
            <Card title="Categories & tags">
              <div className="a-checklist">
                {(cats.data?.items ?? []).map((c) => (
                  <label key={c.id} className="a-check">
                    <input type="checkbox" checked={doc.categories.includes(c.slug)} disabled={!mayEdit} onChange={(e) => set({ categories: e.target.checked ? [...doc.categories, c.slug] : doc.categories.filter((x) => x !== c.slug) })} />
                    {c.name}
                  </label>
                ))}
                {cats.data && !cats.data.items.length && <p className="a-muted a-small">No categories yet. <Link className="a-link" to="/admin/blog-categories">Add one</Link></p>}
              </div>
              <Field label="Tags" className="a-mt"><TagsInput value={doc.tags} onChange={(tags) => set({ tags })} disabled={!mayEdit} /></Field>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export const BlogEditor = () => <Editor kind="blog" />;
export const PageEditor = () => <Editor kind="page" />;
