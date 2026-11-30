import { useState } from 'react'
import type { DBShape } from '../ports/storage'
import { toFaDigits, dateToJalali, formatJalali } from '../lib/jalali'
import { addSticky, removeSticky, addNotebook, removeNotebook } from '../store'
import { useFilter, type Col } from '../components/useFilter'
import { Field } from '../components/Field'

const STICKY_COLORS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#e9d5ff']

export default function NotesView({ db }: { db: DBShape }) {
  const [tab, setTab] = useState<'notebook' | 'sticky'>('notebook')
  const stickies = (db.stickyNotes ?? [])
  const notebook = (db.notebook ?? [])

  // notebook state
  const [nbTitle, setNbTitle] = useState('')
  const [nbBody, setNbBody] = useState('')
  const [nbTag, setNbTag] = useState('')
  const cols: Col<(typeof notebook)[number]>[] = [
    { key: 'title', label: 'عنوان', value: e => e.title, sortable: true },
    { key: 'tag', label: 'برچسب', value: e => e.tag, sortable: true },
    { key: 'updated', label: 'به‌روزرسانی', value: e => e.updatedAt, sortable: true },
  ]
  const { q, setQ, filtered } = useFilter(notebook, cols)

  const addNb = () => {
    if (!nbTitle.trim()) return
    addNotebook(nbTitle.trim(), nbBody, nbTag.trim() || 'عمومی')
    setNbTitle(''); setNbBody(''); setNbTag('')
  }

  // sticky state
  const [skText, setSkText] = useState('')
  const [skColor, setSkColor] = useState(STICKY_COLORS[0])
  const addSk = () => {
    if (!skText.trim()) return
    addSticky(skText.trim(), skColor)
    setSkText('')
  }

  return (
    <>
      <div className="nav">
        <button className={tab === 'notebook' ? 'on' : ''} onClick={() => setTab('notebook')}>نوت‌بوک</button>
        <button className={tab === 'sticky' ? 'on' : ''} onClick={() => setTab('sticky')}>استیکی‌نوت ({toFaDigits(stickies.length)})</button>
      </div>

      {tab === 'notebook' && (
        <>
          <div className="card">
            <h3>نوشتار جدید</h3>
            <Field label="عنوان" help="موضوع نوشتار">
              <input type="text" value={nbTitle} onChange={e => setNbTitle(e.target.value)} placeholder="مثلا: ایده‌های سرمایه‌گذاری" />
            </Field>
            <Field label="برچسب" help="برای دسته‌بندی و فیلتر">
              <input type="text" value={nbTag} onChange={e => setNbTag(e.target.value)} placeholder="مالی، برنامه‌ریزی، ایده…" />
            </Field>
            <Field label="متن" help="هر چیزی که می‌خواهید یادداشت کنید">
              <textarea value={nbBody} onChange={e => setNbBody(e.target.value)} placeholder="متن نوشتار…" style={{ minHeight: 140 }} />
            </Field>
            <button className="btn ac" style={{ marginTop: 8 }} onClick={addNb}>＋ افزودن</button>
          </div>

          <div className="card">
            <h3>نوت‌بوک ({toFaDigits(notebook.length)})</h3>
            <div className="filterbar">
              <input type="search" placeholder="جستجو در نوشتارها…" value={q} onChange={e => setQ(e.target.value)} />
            </div>
            {filtered.length === 0 && <div className="empty"><b>نوشتاری نیست</b>اولین نوشتارت را اضافه کن</div>}
            {filtered.map(e => (
              <div key={e.id} className="row" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <b>{e.title}</b>
                  <div className="note">
                    <span className="tag">{e.tag}</span>
                    <span style={{ marginInlineStart: 8 }}>{formatJalali(dateToJalali(e.updatedAt))}</span>
                  </div>
                  <p style={{ fontSize: 13, marginTop: 4, whiteSpace: 'pre-wrap' }}>{e.body}</p>
                </div>
                <button className="btn bad sm" onClick={() => removeNotebook(e.id)}>حذف</button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'sticky' && (
        <>
          <div className="card">
            <h3>استیکی‌نوت جدید</h3>
            <Field label="متن" help="یادداشت کوتاه">
              <textarea value={skText} onChange={e => setSkText(e.target.value)} placeholder="یادداشت…" style={{ minHeight: 60 }} />
            </Field>
            <Field label="رنگ" help="رنگ استیکری">
              <div style={{ display: 'flex', gap: 6 }}>
                {STICKY_COLORS.map(c => (
                  <button key={c} onClick={() => setSkColor(c)}
                    style={{ width: 28, height: 28, borderRadius: 6, background: c, border: skColor === c ? '2px solid var(--ac)' : '1px solid var(--bd)', cursor: 'pointer' }} />
                ))}
              </div>
            </Field>
            <button className="btn ac" style={{ marginTop: 8 }} onClick={addSk}>＋ چسبان</button>
          </div>

          <div className="card">
            <h3>استیکی‌نوت‌ها ({toFaDigits(stickies.length)})</h3>
            {stickies.length === 0 && <div className="empty"><b>استیکی‌نوتی نیست</b>یک یادداشت کوتاه چسبان</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
              {stickies.map(s => (
                <div key={s.id} className="sticky" style={{ background: s.color, color: '#1a1d24' }}>
                  <button className="del" onClick={() => removeSticky(s.id)}>✕</button>
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{s.text}</div>
                  <div style={{ fontSize: 10, opacity: 0.6, marginTop: 6 }}>{formatJalali(dateToJalali(s.createdAt))}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}
