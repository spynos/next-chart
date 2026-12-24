import { useRef, useState } from 'react'
import { go } from '@/App'
import { download, copyText, safeFilename } from '@/lib/export'
import { encodeShare, newId, parseTemplateJson, shareUrl, templateJson } from '@/lib/store'
import { SCHEMA_VERSION, type Template } from '@/lib/types'
import { BUILTIN, isBuiltin } from '@/templates'

interface Props {
  custom: Template[]
  onChange: (list: Template[]) => void
  onAdd: (t: Template) => void
}

export default function Home({ custom, onChange, onAdd }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(''), 3000)
  }

  const create = () => {
    const t: Template = {
      schema: SCHEMA_VERSION,
      id: newId('t'),
      name: '새 서식',
      category: '내 서식',
      sections: [{ id: newId('s'), title: '구획 1', fields: [] }],
    }
    onAdd(t)
    go(`/edit/${t.id}`)
  }

  const duplicate = (src: Template) => {
    const t: Template = { ...structuredClone(src), id: newId('t'), name: `${src.name} (사본)`, author: undefined }
    onAdd(t)
    go(`/edit/${t.id}`)
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const t = parseTemplateJson(await file.text())
      const clash = isBuiltin(t.id) || custom.some((c) => c.id === t.id)
      onAdd(clash ? { ...t, id: newId('t') } : t)
      flash(`"${t.name}" 서식을 가져왔습니다.`)
    } catch (e) {
      flash(e instanceof Error ? e.message : '서식을 가져오지 못했습니다.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const share = async (t: Template) => {
    const url = shareUrl(await encodeShare(t))
    flash((await copyText(url)) ? '공유 링크를 복사했습니다. 링크를 받은 사람은 바로 서식을 쓸 수 있습니다.' : '링크를 복사하지 못했습니다.')
  }

  const remove = (t: Template) => {
    if (confirm(`"${t.name}" 서식을 삭제할까요? 되돌릴 수 없습니다.`)) onChange(custom.filter((c) => c.id !== t.id))
  }

  const card = (t: Template, mine: boolean) => (
    <article key={t.id} className="card tpl">
      <div className="tpl-body">
        <h3>{t.name}</h3>
        {t.description && <p className="muted">{t.description}</p>}
        <p className="meta">
          구획 {t.sections.length} · 항목 {t.sections.reduce((n, s) => n + s.fields.length, 0)}
          {t.updatedAt && ` · ${t.updatedAt} 수정`}
        </p>
      </div>
      <div className="tpl-actions">
        <a className="btn primary" href={`#/fill/${encodeURIComponent(t.id)}`}>
          작성하기
        </a>
        {mine && (
          <a className="btn" href={`#/edit/${encodeURIComponent(t.id)}`}>
            수정
          </a>
        )}
        <button type="button" className="btn" onClick={() => duplicate(t)}>
          {mine ? '복제' : '복제해서 수정'}
        </button>
        <button type="button" className="btn" onClick={() => share(t)}>
          공유 링크
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => download(`${safeFilename(t.name)}.nextchart.json`, templateJson(t), 'application/json')}
        >
          파일로 내보내기
        </button>
        {mine && (
          <button type="button" className="btn danger" onClick={() => remove(t)}>
            삭제
          </button>
        )}
      </div>
    </article>
  )

  const categories = [...new Set(BUILTIN.map((t) => t.category ?? '기본 서식'))]

  return (
    <div className="home">
      <section className="hero">
        <h1>서식에 맞춰 쓰고, 쓰던 차트에 붙여넣으세요</h1>
        <p>
          NextChart는 진료기록을 저장하지 않습니다. 정해둔 서식대로 입력하면 어떤 전자차트의 메모란에도 붙여넣을 수 있는 텍스트로
          정리해 드립니다. 로그인 없이 바로 사용할 수 있습니다.
        </p>
        <ol className="steps">
          <li>
            <b>1</b> 서식 선택
          </li>
          <li>
            <b>2</b> 항목 입력
          </li>
          <li>
            <b>3</b> 텍스트 복사 또는 파일 저장
          </li>
        </ol>
      </section>

      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}

      {categories.map((c) => (
        <section key={c}>
          <h2 className="sec-title">{c}</h2>
          <div className="tpl-list">{BUILTIN.filter((t) => (t.category ?? '기본 서식') === c).map((t) => card(t, false))}</div>
        </section>
      ))}

      <section>
        <div className="sec-head">
          <h2 className="sec-title">내 서식</h2>
          <div className="row">
            <button type="button" className="btn primary" onClick={create}>
              + 새 서식 만들기
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              서식 파일 가져오기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => importFile(e.target.files?.[0])}
            />
          </div>
        </div>
        {custom.length === 0 ? (
          <p className="empty-line">
            아직 만든 서식이 없습니다. 새로 만들거나, 기본 서식을 복제해 목적에 맞게 고쳐 쓰세요. 만든 서식은 이 브라우저에만
            보관되며 파일이나 링크로 공유할 수 있습니다.
          </p>
        ) : (
          <div className="tpl-list">{custom.map((t) => card(t, true))}</div>
        )}
      </section>
    </div>
  )
}
