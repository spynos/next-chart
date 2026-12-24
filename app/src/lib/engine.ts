// 서식 실행 엔진: 표시 조건, 자동 계산, 값 → 문자열 변환
import { detailKey, type Compute, type Condition, type Field, type Section, type Template, type Values } from './types'

export function allFields(t: Template): Field[] {
  return t.sections.flatMap((s) => s.fields)
}

function isBlank(s: string | undefined): boolean {
  return s == null || s.trim() === ''
}

function num(s: string | undefined): number | undefined {
  if (isBlank(s)) return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

/** "id" 또는 "group.sub" 참조를 문자열 값으로 해석 */
export function refValue(ref: string, values: Values): string | undefined {
  const [id, sub] = ref.split('.')
  const v = values[id]
  if (sub) {
    if (v && typeof v === 'object' && !Array.isArray(v)) return v[sub]
    return undefined
  }
  return typeof v === 'string' ? v : undefined
}

function parseDate(s: string | undefined): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined
  const d = new Date(`${s}T00:00:00`)
  return Number.isNaN(d.getTime()) ? undefined : d
}

export function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 자동 계산 결과. 계산할 수 없으면 undefined */
export function compute(c: Compute, values: Values): string | undefined {
  switch (c.fn) {
    case 'bmi': {
      const h = num(refValue(c.args[0] ?? '', values))
      const w = num(refValue(c.args[1] ?? '', values))
      if (!h || !w || h <= 0 || w <= 0) return undefined
      return (w / (h / 100) ** 2).toFixed(1)
    }
    case 'age': {
      const birth = parseDate(refValue(c.args[0] ?? '', values))
      const ref = parseDate(refValue(c.args[1] ?? '', values)) ?? parseDate(today())
      if (!birth || !ref || ref < birth) return undefined
      let age = ref.getFullYear() - birth.getFullYear()
      const before =
        ref.getMonth() < birth.getMonth() ||
        (ref.getMonth() === birth.getMonth() && ref.getDate() < birth.getDate())
      if (before) age -= 1
      return String(age)
    }
    case 'percent': {
      const a = num(refValue(c.args[0] ?? '', values))
      const b = num(refValue(c.args[1] ?? '', values))
      if (a == null || !b || b <= 0) return undefined
      return String(Math.round((a / b) * 100))
    }
    case 'parity': {
      // 산과력 묶음: 하나라도 1 이상이면 속발성, 모두 입력되고 전부 0이면 원발성
      const g = values[c.args[0] ?? '']
      if (!g || typeof g !== 'object' || Array.isArray(g)) return undefined
      const nums = Object.values(g).map((x) => num(x))
      if (nums.some((n) => n != null && n > 0)) return '속발성'
      const expected = Number(c.args[1] ?? nums.length)
      if (nums.length >= expected && nums.length > 0 && nums.every((n) => n === 0)) return '원발성'
      return undefined
    }
  }
}

function matches(cond: Condition, values: Values): boolean {
  const v = values[cond.field]
  const selected = Array.isArray(v) ? v : typeof v === 'string' && v !== '' ? [v] : []
  if (cond.in && cond.in.length > 0 && !selected.some((s) => cond.in!.includes(s))) return false
  if (cond.notIn && selected.some((s) => cond.notIn!.includes(s))) return false
  return true
}

/** 화면·출력에 표시되는 항목 id 집합 (조건의 대상 항목이 숨겨지면 함께 숨김) */
export function visibleIds(t: Template, values: Values): Set<string> {
  const fieldSection = new Map<string, Section>()
  const byId = new Map<string, Field>()
  for (const s of t.sections)
    for (const f of s.fields) {
      fieldSection.set(f.id, s)
      byId.set(f.id, f)
    }
  const memo = new Map<string, boolean>()
  const condOk = (c: Condition | undefined, depth: number): boolean => {
    if (!c) return true
    if (!byId.has(c.field)) return true // 대상이 없으면 조건 무시
    return fieldVisible(c.field, depth + 1) && matches(c, values)
  }
  const fieldVisible = (id: string, depth: number): boolean => {
    if (memo.has(id)) return memo.get(id)!
    if (depth > 20) return true // 순환 참조 방어
    const f = byId.get(id)!
    const ok = condOk(fieldSection.get(id)!.showIf, depth) && condOk(f.showIf, depth)
    memo.set(id, ok)
    return ok
  }
  const out = new Set<string>()
  for (const id of byId.keys()) if (fieldVisible(id, 0)) out.add(id)
  return out
}

/** 선택된 값 중 상세 입력칸을 여는 선택지가 있는지 */
export function detailOpen(f: Field, values: Values): boolean {
  if (!f.detailOn?.length) return false
  const v = values[f.id]
  const selected = Array.isArray(v) ? v : typeof v === 'string' ? [v] : []
  return selected.some((s) => f.detailOn!.includes(s))
}

/** 계산 항목의 현재 값 (자동 계산 우선, 불가하면 직접 입력값) */
export function computedValue(f: Field, values: Values): { value: string; auto: boolean } {
  const auto = f.compute ? compute(f.compute, values) : undefined
  if (auto != null) return { value: auto, auto: true }
  const manual = values[f.id]
  return { value: typeof manual === 'string' ? manual : '', auto: false }
}

const withUnit = (v: string, unit?: string) => (unit ? `${v} ${unit}` : v)

/** 항목 값을 한 줄 문자열로. 비어 있으면 '' */
export function fieldText(f: Field, values: Values): string {
  let base = ''
  switch (f.kind) {
    case 'computed': {
      const { value } = computedValue(f, values)
      base = isBlank(value) ? '' : withUnit(value.trim(), f.unit)
      break
    }
    case 'checks': {
      const v = values[f.id]
      base = Array.isArray(v) ? v.join(', ') : ''
      break
    }
    case 'group': {
      const v = values[f.id]
      const g = v && typeof v === 'object' && !Array.isArray(v) ? v : {}
      base = (f.subfields ?? [])
        .filter((s) => !isBlank(g[s.id]))
        .map((s) => `${s.label} ${withUnit(g[s.id].trim(), s.unit)}`)
        .join(', ')
      break
    }
    default: {
      const v = values[f.id]
      base = typeof v === 'string' && !isBlank(v) ? withUnit(v.trim(), f.unit) : ''
    }
  }
  if (detailOpen(f, values)) {
    const d = values[detailKey(f.id)]
    if (typeof d === 'string' && !isBlank(d)) {
      const label = f.detailLabel ? `${f.detailLabel}: ` : ''
      base = `${base} (${label}${d.trim()})`
    }
  }
  return base
}

/** 서식의 초기값 (오늘 날짜 기본값 등) */
export function initialValues(t: Template): Values {
  const v: Values = {}
  for (const f of allFields(t)) if (f.kind === 'date' && f.defaultToday) v[f.id] = today()
  return v
}

export function randomId(prefix = 'NC'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const buf = new Uint8Array(8)
  crypto.getRandomValues(buf)
  return `${prefix}-${Array.from(buf, (b) => chars[b % chars.length]).join('')}`
}
