import { useState } from 'react'
import { go } from '@/App'
import { newId } from '@/lib/store'
import type { ComputeFn, Condition, Field, FieldKind, Section, SubField, Template } from '@/lib/types'

const KIND_LABEL: Record<FieldKind, string> = {
  text: '한 줄 글',
  textarea: '여러 줄 글',
  number: '숫자',
  date: '날짜',
  radio: '단일 선택',
  checks: '복수 선택',
  group: '묶음 (여러 칸)',
  computed: '자동 계산',
}

const FN_LABEL: Record<ComputeFn, { name: string; args: string[] }> = {
  bmi: { name: 'BMI (체중 ÷ 키²)', args: ['키(cm) 항목', '체중(kg) 항목'] },
  age: { name: '만 나이', args: ['생년월일 항목', '기준일 항목'] },
  percent: { name: '백분율 (A ÷ B × 100)', args: ['A 항목', 'B 항목'] },
  parity: { name: '원발성/속발성 (산과력 묶음 기준)', args: ['산과력 묶음 항목'] },
}

const lines = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)

interface Props {
  template: Template
  onSave: (t: Template) => void
}

export default function Builder({ template, onSave }: Props) {
  const [t, setT] = useState<Template>(() => structuredClone(template))
  const [open, setOpen] = useState<string | null>(null)
  const [saved, setSaved] = useState(true)

  const update = (patch: Partial<Template>) => {
    setT((p) => ({ ...p, ...patch }))
    setSaved(false)
  }
  const setSections = (fn: (s: Section[]) => Section[]) => update({ sections: fn(t.sections) })
  const patchSection = (sid: string, patch: Partial<Section>) =>
    setSections((ss) => ss.map((s) => (s.id === sid ? { ...s, ...patch } : s)))
  const patchField = (sid: string, fid: string, patch: Partial<Field>) =>
    setSections((ss) =>
      ss.map((s) => (s.id === sid ? { ...s, fields: s.fields.map((f) => (f.id === fid ? { ...f, ...patch } : f)) } : s)),
    )
  const move = <T,>(arr: T[], i: number, d: number): T[] => {
    const j = i + d
    if (j < 0 || j >= arr.length) return arr
    const next = [...arr]
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  }

  const save = () => {
    onSave(t)
    setSaved(true)
  }

  const all = t.sections.flatMap((s) => s.fields)
  const choiceFields = all.filter((f) => f.kind === 'radio' || f.kind === 'checks')
  // 계산식 인자로 쓸 수 있는 참조 목록 ("id" 또는 "묶음id.하위id")
  const refs = all.flatMap((f) =>
    f.kind === 'group'
      ? (f.subfields ?? []).map((s) => ({ ref: `${f.id}.${s.id}`, label: `${f.label} › ${s.label}` }))
      : ['number', 'date', 'text'].includes(f.kind)
        ? [{ ref: f.id, label: f.label }]
        : [],
  )
  const groups = all.filter((f) => f.kind === 'group')

  const condEditor = (cond: Condition | undefined, selfId: string, set: (c: Condition | undefined) => void) => {
    const target = choiceFields.find((f) => f.id === cond?.field)
    const hide = !!cond?.notIn
    const picked = (hide ? cond?.notIn : cond?.in) ?? []
    const make = (field: string, vals: string[], h: boolean): Condition => (h ? { field, notIn: vals } : { field, in: vals })
    return (
      <div className="cond">
        <label className="ed">
          <span>표시 조건</span>
          <select
            value={cond?.field ?? ''}
            onChange={(e) => set(e.target.value ? make(e.target.value, [], false) : undefined)}
          >
            <option value="">항상 표시</option>
            {choiceFields
              .filter((f) => f.id !== selfId)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  "{f.label}"의 선택에 따라
                </option>
              ))}
          </select>
        </label>
        {cond && target && (
          <>
            <label className="ed">
              <span>동작</span>
              <select value={hide ? 'hide' : 'show'} onChange={(e) => set(make(cond.field, picked, e.target.value === 'hide'))}>
                <option value="show">아래 값이 선택되면 표시</option>
                <option value="hide">아래 값이 선택되면 숨김</option>
              </select>
            </label>
            <div className="choices">
              {(target.options ?? []).map((o) => (
                <label key={o} className={`chip${picked.includes(o) ? ' on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={picked.includes(o)}
                    onChange={(e) =>
                      set(make(cond.field, e.target.checked ? [...picked, o] : picked.filter((x) => x !== o), hide))
                    }
                  />
                  {o}
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  const fieldEditor = (s: Section, f: Field) => {
    const p = (patch: Partial<Field>) => patchField(s.id, f.id, patch)
    const isChoice = f.kind === 'radio' || f.kind === 'checks'
    return (
      <div className="field-editor">
        <div className="ed-grid">
          <label className="ed grow">
            <span>항목 이름</span>
            <input value={f.label} onChange={(e) => p({ label: e.target.value })} />
          </label>
          <label className="ed">
            <span>코드 (선택)</span>
            <input value={f.code ?? ''} placeholder="예: R01" onChange={(e) => p({ code: e.target.value || undefined })} />
          </label>
          <label className="ed">
            <span>입력 유형</span>
            <select
              value={f.kind}
              onChange={(e) => {
                const kind = e.target.value as FieldKind
                p({
                  kind,
                  options: kind === 'radio' || kind === 'checks' ? (f.options ?? ['없음', '있음']) : undefined,
                  subfields: kind === 'group' ? (f.subfields ?? [{ id: newId('s'), label: '항목 1', kind: 'number' }]) : undefined,
                  compute: kind === 'computed' ? (f.compute ?? { fn: 'bmi', args: [] }) : undefined,
                })
              }}
            >
              {Object.entries(KIND_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="ed">
            <span>너비</span>
            <select value={f.width ?? 'full'} onChange={(e) => p({ width: e.target.value as Field['width'] })}>
              <option value="full">전체</option>
              <option value="half">1/2</option>
              <option value="third">1/3</option>
            </select>
          </label>
          {!isChoice && f.kind !== 'group' && f.kind !== 'date' && f.kind !== 'textarea' && (
            <label className="ed">
              <span>단위 (선택)</span>
              <input value={f.unit ?? ''} placeholder="예: cm" onChange={(e) => p({ unit: e.target.value || undefined })} />
            </label>
          )}
        </div>

        {isChoice && (
          <div className="ed-grid">
            <label className="ed grow">
              <span>선택지 (한 줄에 하나)</span>
              <textarea
                rows={Math.min(8, Math.max(3, (f.options ?? []).length + 1))}
                defaultValue={(f.options ?? []).join('\n')}
                onBlur={(e) => p({ options: lines(e.target.value) })}
              />
            </label>
            <div className="grow">
              <label className="ed">
                <span>상세 입력칸을 여는 선택지 (쉼표로 구분, 선택)</span>
                <input
                  value={(f.detailOn ?? []).join(', ')}
                  placeholder="예: 있음, 기타"
                  onChange={(e) => {
                    const v = e.target.value.split(',').map((x) => x.trimStart())
                    p({ detailOn: v.some((x) => x.trim()) ? v : undefined })
                  }}
                  onBlur={() => p({ detailOn: f.detailOn?.map((x) => x.trim()).filter(Boolean) })}
                />
              </label>
              <label className="ed">
                <span>상세 입력칸 이름</span>
                <input value={f.detailLabel ?? ''} placeholder="예: 약물명" onChange={(e) => p({ detailLabel: e.target.value || undefined })} />
              </label>
            </div>
          </div>
        )}

        {f.kind === 'group' && (
          <div className="subs">
            <span className="ed-title">하위 입력칸</span>
            {(f.subfields ?? []).map((sub, i) => {
              const ps = (patch: Partial<SubField>) =>
                p({ subfields: (f.subfields ?? []).map((x) => (x.id === sub.id ? { ...x, ...patch } : x)) })
              return (
                <div key={sub.id} className="sub-row">
                  <input aria-label="하위 항목 이름" value={sub.label} onChange={(e) => ps({ label: e.target.value })} />
                  <select aria-label="하위 항목 유형" value={sub.kind} onChange={(e) => ps({ kind: e.target.value as SubField['kind'] })}>
                    <option value="number">숫자</option>
                    <option value="text">글</option>
                    <option value="date">날짜</option>
                  </select>
                  <input aria-label="단위" value={sub.unit ?? ''} placeholder="단위" onChange={(e) => ps({ unit: e.target.value || undefined })} />
                  <button type="button" className="icon" title="위로" onClick={() => p({ subfields: move(f.subfields ?? [], i, -1) })}>
                    ↑
                  </button>
                  <button type="button" className="icon" title="아래로" onClick={() => p({ subfields: move(f.subfields ?? [], i, 1) })}>
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon"
                    title="삭제"
                    onClick={() => p({ subfields: (f.subfields ?? []).filter((x) => x.id !== sub.id) })}
                  >
                    ✕
                  </button>
                </div>
              )
            })}
            <button
              type="button"
              className="btn small"
              onClick={() => p({ subfields: [...(f.subfields ?? []), { id: newId('s'), label: '새 항목', kind: 'number' }] })}
            >
              + 하위 입력칸
            </button>
          </div>
        )}

        {f.kind === 'computed' && f.compute && (
          <div className="ed-grid">
            <label className="ed">
              <span>계산식</span>
              <select value={f.compute.fn} onChange={(e) => p({ compute: { fn: e.target.value as ComputeFn, args: [] } })}>
                {Object.entries(FN_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            {FN_LABEL[f.compute.fn].args.map((label, i) => {
              const parity = f.compute!.fn === 'parity'
              return (
                <label key={label} className="ed">
                  <span>{label}</span>
                  <select
                    value={f.compute!.args[i] ?? ''}
                    onChange={(e) => {
                      const args = [...f.compute!.args]
                      args[i] = e.target.value
                      if (parity) args[1] = String(groups.find((g) => g.id === e.target.value)?.subfields?.length ?? 0)
                      p({ compute: { ...f.compute!, args } })
                    }}
                  >
                    <option value="">선택</option>
                    {(parity ? groups.map((g) => ({ ref: g.id, label: g.label })) : refs).map((r) => (
                      <option key={r.ref} value={r.ref}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              )
            })}
          </div>
        )}

        <div className="ed-grid">
          <label className="ed grow">
            <span>도움말 (선택)</span>
            <input value={f.note ?? ''} onChange={(e) => p({ note: e.target.value || undefined })} />
          </label>
          {f.kind === 'date' && (
            <label className="check">
              <input type="checkbox" checked={!!f.defaultToday} onChange={(e) => p({ defaultToday: e.target.checked || undefined })} />
              오늘 날짜를 기본값으로
            </label>
          )}
          {f.kind === 'text' && (
            <label className="check">
              <input type="checkbox" checked={!!f.autoId} onChange={(e) => p({ autoId: e.target.checked || undefined })} />
              무작위 번호 생성 버튼
            </label>
          )}
        </div>
        {condEditor(f.showIf, f.id, (c) => p({ showIf: c }))}
      </div>
    )
  }

  return (
    <div className="builder">
      <div className="page-head">
        <div>
          <a className="back" href="#/">
            ← 서식 목록
          </a>
          <h1>서식 편집</h1>
        </div>
        <div className="row">
          <span className={`save-state${saved ? '' : ' unsaved'}`}>{saved ? '저장됨' : '저장되지 않은 변경'}</span>
          <button type="button" className="btn primary" onClick={save}>
            저장
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              save()
              go(`/fill/${t.id}`)
            }}
          >
            저장하고 작성해 보기
          </button>
        </div>
      </div>

      <div className="card">
        <div className="ed-grid">
          <label className="ed grow">
            <span>서식 이름</span>
            <input value={t.name} onChange={(e) => update({ name: e.target.value })} />
          </label>
          <label className="ed">
            <span>만든 이 (선택)</span>
            <input value={t.author ?? ''} onChange={(e) => update({ author: e.target.value || undefined })} />
          </label>
        </div>
        <label className="ed">
          <span>설명 (선택)</span>
          <input value={t.description ?? ''} onChange={(e) => update({ description: e.target.value || undefined })} />
        </label>
      </div>

      {t.sections.map((s, si) => (
        <div key={s.id} className="card bsection">
          <div className="bsection-head">
            <input className="title-input" aria-label="구획 이름" value={s.title} onChange={(e) => patchSection(s.id, { title: e.target.value })} />
            <button type="button" className="icon" title="구획 위로" onClick={() => setSections((ss) => move(ss, si, -1))}>
              ↑
            </button>
            <button type="button" className="icon" title="구획 아래로" onClick={() => setSections((ss) => move(ss, si, 1))}>
              ↓
            </button>
            <button
              type="button"
              className="icon"
              title="구획 삭제"
              onClick={() =>
                (s.fields.length === 0 || confirm(`"${s.title}" 구획과 그 안의 항목을 모두 삭제할까요?`)) &&
                setSections((ss) => ss.filter((x) => x.id !== s.id))
              }
            >
              ✕
            </button>
          </div>
          {condEditor(s.showIf, '', (c) => patchSection(s.id, { showIf: c }))}

          <ul className="bfields">
            {s.fields.map((f, fi) => (
              <li key={f.id} className={open === f.id ? 'open' : ''}>
                <div className="bfield-row">
                  <button type="button" className="bfield-main" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)}>
                    {f.code && <span className="code">{f.code}</span>}
                    <span className="bfield-label">{f.label || '(이름 없음)'}</span>
                    <span className="kind">{KIND_LABEL[f.kind]}</span>
                    {f.showIf && <span className="kind">조건부</span>}
                  </button>
                  <button type="button" className="icon" title="위로" onClick={() => patchSection(s.id, { fields: move(s.fields, fi, -1) })}>
                    ↑
                  </button>
                  <button type="button" className="icon" title="아래로" onClick={() => patchSection(s.id, { fields: move(s.fields, fi, 1) })}>
                    ↓
                  </button>
                  <button type="button" className="icon" title="삭제" onClick={() => patchSection(s.id, { fields: s.fields.filter((x) => x.id !== f.id) })}>
                    ✕
                  </button>
                </div>
                {open === f.id && fieldEditor(s, f)}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              const f: Field = { id: newId('f'), label: '새 항목', kind: 'text' }
              patchSection(s.id, { fields: [...s.fields, f] })
              setOpen(f.id)
            }}
          >
            + 항목 추가
          </button>
        </div>
      ))}

      <button
        type="button"
        className="btn"
        onClick={() => setSections((ss) => [...ss, { id: newId('s'), title: `구획 ${ss.length + 1}`, fields: [] }])}
      >
        + 구획 추가
      </button>
    </div>
  )
}
