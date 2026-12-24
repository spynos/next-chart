import { useEffect, useState } from 'react'
import { go } from '@/App'
import { decodeShare } from '@/lib/store'
import type { Template } from '@/lib/types'

interface Props {
  data: string
  onSave: (t: Template) => void
  onUseOnce: (t: Template) => void
}

/** 공유 링크로 받은 서식을 확인한 뒤 저장하거나 한 번만 사용한다. */
export default function ImportShared({ data, onSave, onUseOnce }: Props) {
  const [t, setT] = useState<Template | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    decodeShare(data).then(
      (x) => alive && setT(x),
      (e) => alive && setError(e instanceof Error ? e.message : '공유 링크를 해석할 수 없습니다.'),
    )
    return () => {
      alive = false
    }
  }, [data])

  if (error)
    return (
      <div className="empty">
        <p>{error}</p>
        <a className="btn" href="#/">
          서식 목록으로
        </a>
      </div>
    )
  if (!t) return <div className="empty">서식을 불러오는 중…</div>

  return (
    <div className="narrow">
      <h1>공유받은 서식</h1>
      <div className="card">
        <h3>{t.name}</h3>
        {t.description && <p className="muted">{t.description}</p>}
        {t.author && <p className="meta">만든 이: {t.author}</p>}
        <ul className="outline">
          {t.sections.map((s) => (
            <li key={s.id}>
              <b>{s.title}</b> — {s.fields.map((f) => f.label).join(', ') || '항목 없음'}
            </li>
          ))}
        </ul>
        <div className="row">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              onSave(t)
              go(`/fill/${t.id}`)
            }}
          >
            내 서식에 저장하고 사용
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onUseOnce(t)
              go(`/fill/${t.id}`)
            }}
          >
            저장하지 않고 한 번만 사용
          </button>
        </div>
      </div>
    </div>
  )
}
