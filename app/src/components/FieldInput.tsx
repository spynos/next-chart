import { computedValue, detailOpen, randomId } from '@/lib/engine'
import { detailKey, type Field, type Value, type Values } from '@/lib/types'

interface Props {
  field: Field
  values: Values
  onChange: (id: string, v: Value | undefined) => void
}

export default function FieldInput({ field: f, values, onChange }: Props) {
  const v = values[f.id]
  const s = typeof v === 'string' ? v : ''
  const labelId = `l_${f.id}`
  let control

  switch (f.kind) {
    case 'textarea':
      control = (
        <textarea
          aria-labelledby={labelId}
          rows={3}
          value={s}
          placeholder={f.placeholder}
          onChange={(e) => onChange(f.id, e.target.value)}
        />
      )
      break
    case 'radio':
      control = (
        <div className="choices" role="radiogroup" aria-labelledby={labelId}>
          {(f.options ?? []).map((o) => (
            <label key={o} className={`chip${s === o ? ' on' : ''}`}>
              <input
                type="radio"
                name={f.id}
                checked={s === o}
                // 선택된 항목을 다시 누르면 선택 해제
                onClick={() => s === o && onChange(f.id, undefined)}
                onChange={() => onChange(f.id, o)}
              />
              {o}
            </label>
          ))}
        </div>
      )
      break
    case 'checks': {
      const arr = Array.isArray(v) ? v : []
      control = (
        <div className="choices" role="group" aria-labelledby={labelId}>
          {(f.options ?? []).map((o) => (
            <label key={o} className={`chip${arr.includes(o) ? ' on' : ''}`}>
              <input
                type="checkbox"
                checked={arr.includes(o)}
                onChange={(e) => {
                  // 서식에 정의된 선택지 순서를 유지
                  const next = (f.options ?? []).filter((x) => (x === o ? e.target.checked : arr.includes(x)))
                  onChange(f.id, next.length ? next : undefined)
                }}
              />
              {o}
            </label>
          ))}
        </div>
      )
      break
    }
    case 'group': {
      const g = v && typeof v === 'object' && !Array.isArray(v) ? v : {}
      control = (
        <div className="group" role="group" aria-labelledby={labelId}>
          {(f.subfields ?? []).map((sub) => (
            <label key={sub.id} className="sub">
              <span className="sub-label">{sub.label}</span>
              <span className="with-unit">
                <input
                  type={sub.kind === 'date' ? 'date' : 'text'}
                  inputMode={sub.kind === 'number' ? 'decimal' : undefined}
                  value={g[sub.id] ?? ''}
                  onChange={(e) => onChange(f.id, { ...g, [sub.id]: e.target.value })}
                />
                {sub.unit && <span className="unit">{sub.unit}</span>}
              </span>
            </label>
          ))}
        </div>
      )
      break
    }
    case 'computed': {
      const c = computedValue(f, values)
      control = (
        <span className="with-unit">
          <input
            aria-labelledby={labelId}
            className={c.auto ? 'auto' : ''}
            value={c.value}
            readOnly={c.auto}
            placeholder="자동 계산 (직접 입력 가능)"
            onChange={(e) => onChange(f.id, e.target.value)}
          />
          {f.unit && <span className="unit">{f.unit}</span>}
          {c.auto && <span className="badge">자동</span>}
        </span>
      )
      break
    }
    default:
      control = (
        <span className="with-unit">
          <input
            aria-labelledby={labelId}
            type={f.kind === 'date' ? 'date' : 'text'}
            inputMode={f.kind === 'number' ? 'decimal' : undefined}
            value={s}
            placeholder={f.placeholder}
            onChange={(e) => onChange(f.id, e.target.value)}
          />
          {f.unit && <span className="unit">{f.unit}</span>}
          {f.autoId && (
            <button type="button" className="btn small" onClick={() => onChange(f.id, randomId())}>
              번호 생성
            </button>
          )}
        </span>
      )
  }

  const dk = detailKey(f.id)
  return (
    <div className={`field w-${f.width ?? 'full'}`}>
      <div className="field-label" id={labelId}>
        {f.code && <span className="code">{f.code}</span>}
        {f.label}
      </div>
      {control}
      {detailOpen(f, values) && (
        <input
          className="detail"
          aria-label={f.detailLabel || '상세 내용'}
          placeholder={f.detailLabel || '상세 내용'}
          value={typeof values[dk] === 'string' ? (values[dk] as string) : ''}
          onChange={(e) => onChange(dk, e.target.value)}
        />
      )}
      {f.note && <div className="note">{f.note}</div>}
    </div>
  )
}
