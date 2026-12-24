import { useEffect, useMemo, useState } from 'react'
import FieldInput from '@/components/FieldInput'
import { initialValues, today, visibleIds } from '@/lib/engine'
import { copyText, download, safeFilename, toCsv, toJson, toText, type TextOptions } from '@/lib/export'
import type { Template, Value, Values } from '@/lib/types'

const OPT_KEY = 'nextchart.textOptions.v1'

function loadOptions(): TextOptions {
  try {
    const o = JSON.parse(localStorage.getItem(OPT_KEY) ?? '{}')
    return { showCodes: o.showCodes === true, includeEmpty: o.includeEmpty === true }
  } catch {
    return { showCodes: false, includeEmpty: false }
  }
}

export default function Fill({ template: t }: { template: Template }) {
  // 입력값은 메모리에만 둔다. 저장하지 않으며 새로고침하면 사라진다.
  const [values, setValues] = useState<Values>(() => initialValues(t))
  const [dirty, setDirty] = useState(false)
  const [opt, setOpt] = useState<TextOptions>(loadOptions)
  const [manual, setManual] = useState<string | null>(null) // 미리보기를 직접 고친 경우
  const [toast, setToast] = useState('')

  const visible = useMemo(() => visibleIds(t, values), [t, values])
  const generated = useMemo(() => toText(t, values, opt), [t, values, opt])
  const text = manual ?? generated

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const change = (id: string, v: Value | undefined) => {
    setValues((prev) => ({ ...prev, [id]: v }))
    setDirty(true)
  }

  const setOption = (patch: Partial<TextOptions>) => {
    const next = { ...opt, ...patch }
    setOpt(next)
    localStorage.setItem(OPT_KEY, JSON.stringify(next))
  }

  const reset = () => {
    if (dirty && !confirm('입력한 내용을 모두 지우고 새 기록을 시작할까요?')) return
    setValues(initialValues(t))
    setManual(null)
    setDirty(false)
  }

  const base = `${safeFilename(t.name)}_${today()}`

  return (
    <div className="fill">
      <section className="form-col">
        <div className="page-head">
          <div>
            <a className="back" href="#/">
              ← 서식 목록
            </a>
            <h1>{t.name}</h1>
            {t.description && <p className="muted">{t.description}</p>}
          </div>
          <button type="button" className="btn" onClick={reset}>
            새 기록
          </button>
        </div>

        {t.sections.map((s) => {
          const fields = s.fields.filter((f) => visible.has(f.id))
          if (fields.length === 0) return null
          return (
            <fieldset key={s.id} className="card section">
              <legend>{s.title}</legend>
              {s.note && <p className="note section-note">{s.note}</p>}
              <div className="grid">
                {fields.map((f) => (
                  <FieldInput key={f.id} field={f} values={values} onChange={change} />
                ))}
              </div>
            </fieldset>
          )
        })}
      </section>

      <aside className="out-col">
        <div className="card out">
          <div className="out-head">
            <h2>내보내기</h2>
            {manual != null && (
              <button type="button" className="link" onClick={() => setManual(null)}>
                입력값으로 다시 생성
              </button>
            )}
          </div>
          <p className="muted small-text">
            아래 텍스트를 복사해 사용 중인 전자차트의 진료메모란에 붙여넣으세요. 직접 고쳐 쓸 수도 있습니다.
          </p>
          <textarea
            className="out-text"
            aria-label="내보낼 텍스트"
            value={text}
            spellCheck={false}
            onChange={(e) => setManual(e.target.value)}
          />
          {manual != null && <p className="warn small-text">직접 수정한 상태입니다. 이후 입력 변경은 반영되지 않습니다.</p>}
          <div className="opts">
            <label>
              <input type="checkbox" checked={opt.showCodes} onChange={(e) => setOption({ showCodes: e.target.checked })} />
              항목 코드 표시
            </label>
            <label>
              <input type="checkbox" checked={opt.includeEmpty} onChange={(e) => setOption({ includeEmpty: e.target.checked })} />
              빈 항목 포함
            </label>
          </div>
          <button
            type="button"
            className="btn primary block"
            onClick={async () => setToast((await copyText(text)) ? '클립보드에 복사했습니다.' : '복사하지 못했습니다. 직접 선택해 복사하세요.')}
          >
            텍스트 복사
          </button>
          <div className="file-row">
            <span className="muted small-text">파일로 저장</span>
            <button type="button" className="btn small" onClick={() => download(`${base}.txt`, text, 'text/plain')}>
              .txt
            </button>
            <button type="button" className="btn small" onClick={() => download(`${base}.csv`, toCsv(t, values), 'text/csv')}>
              .csv
            </button>
            <button type="button" className="btn small" onClick={() => download(`${base}.json`, toJson(t, values), 'application/json')}>
              .json
            </button>
          </div>
          <p className="muted small-text">
            입력 내용은 저장되지 않습니다. 창을 닫거나 새로고침하면 사라지니, 먼저 복사하거나 파일로 저장하세요.
          </p>
        </div>
      </aside>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
