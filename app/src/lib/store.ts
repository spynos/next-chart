// 사용자 서식 보관(브라우저 localStorage) · 가져오기 검증 · 파일/링크 공유
// 주의: 여기에는 "서식"만 저장한다. 진료기록(입력값)은 어디에도 저장하지 않는다.
import { SCHEMA_VERSION, type Condition, type Field, type Section, type SubField, type Template } from './types'

const KEY = 'nextchart.templates.v1'
const MAX_JSON = 300_000 // 가져오는 서식 크기 상한(문자)

const KINDS = ['text', 'textarea', 'number', 'date', 'radio', 'checks', 'group', 'computed']
const SUBKINDS = ['text', 'number', 'date']
const FNS = ['bmi', 'age', 'percent', 'parity']
const WIDTHS = ['full', 'half', 'third']

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

const str = (v: unknown, max = 300): string | undefined =>
  typeof v === 'string' && v.trim() !== '' ? v.slice(0, max) : undefined

const strList = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.slice(0, 200))
  return out.length ? out.slice(0, 100) : undefined
}

function cond(v: unknown): Condition | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const field = str(o.field, 80)
  if (!field) return undefined
  const c: Condition = { field }
  const inn = strList(o.in)
  const notIn = strList(o.notIn)
  if (inn) c.in = inn
  if (notIn) c.notIn = notIn
  return inn || notIn ? c : undefined
}

/**
 * 외부에서 온 JSON을 신뢰하지 않고 알려진 속성만 골라 서식으로 정규화한다.
 * 형식이 맞지 않으면 오류를 던진다.
 */
export function normalizeTemplate(raw: unknown): Template {
  if (!raw || typeof raw !== 'object') throw new Error('서식 형식이 올바르지 않습니다.')
  const o = raw as Record<string, unknown>
  if (typeof o.schema === 'number' && o.schema > SCHEMA_VERSION)
    throw new Error('더 새로운 버전의 NextChart에서 만든 서식입니다.')
  const name = str(o.name, 100)
  if (!name) throw new Error('서식 이름이 없습니다.')
  if (!Array.isArray(o.sections)) throw new Error('서식에 구획(sections)이 없습니다.')
  // 구획 id와 항목 id는 서로 다른 이름공간
  const seenBy: Record<string, Set<string>> = { s: new Set(), f: new Set() }
  const uniq = (id: unknown, prefix: 's' | 'f'): string => {
    const seen = seenBy[prefix]
    let s = typeof id === 'string' && /^[\w-]{1,60}$/.test(id) ? id : newId(prefix)
    while (seen.has(s)) s = newId(prefix)
    seen.add(s)
    return s
  }
  const sections: Section[] = o.sections.slice(0, 60).map((sv) => {
    const s = (sv ?? {}) as Record<string, unknown>
    const fields: Field[] = (Array.isArray(s.fields) ? s.fields : []).slice(0, 200).map((fv) => {
      const f = (fv ?? {}) as Record<string, unknown>
      const kind = KINDS.includes(f.kind as string) ? (f.kind as Field['kind']) : 'text'
      const out: Field = { id: uniq(f.id, 'f'), label: str(f.label, 200) ?? '항목', kind }
      const code = str(f.code, 20)
      if (code) out.code = code
      for (const k of ['unit', 'placeholder', 'note', 'detailLabel'] as const) {
        const v = str(f[k])
        if (v) out[k] = v
      }
      if (WIDTHS.includes(f.width as string)) out.width = f.width as Field['width']
      const options = strList(f.options)
      if (options && (kind === 'radio' || kind === 'checks')) out.options = options
      const detailOn = strList(f.detailOn)
      if (detailOn) out.detailOn = detailOn
      const showIf = cond(f.showIf)
      if (showIf) out.showIf = showIf
      if (f.autoId === true) out.autoId = true
      if (f.defaultToday === true) out.defaultToday = true
      if (kind === 'group') {
        const subSeen = new Set<string>()
        out.subfields = (Array.isArray(f.subfields) ? f.subfields : []).slice(0, 40).map((xv) => {
          const x = (xv ?? {}) as Record<string, unknown>
          let id = typeof x.id === 'string' && /^[\w-]{1,60}$/.test(x.id) ? x.id : newId('s')
          while (subSeen.has(id)) id = newId('s')
          subSeen.add(id)
          const sub: SubField = {
            id,
            label: str(x.label, 100) ?? '항목',
            kind: SUBKINDS.includes(x.kind as string) ? (x.kind as SubField['kind']) : 'text',
          }
          const unit = str(x.unit, 40)
          if (unit) sub.unit = unit
          return sub
        })
      }
      if (kind === 'computed' && f.compute && typeof f.compute === 'object') {
        const c = f.compute as Record<string, unknown>
        if (FNS.includes(c.fn as string))
          out.compute = {
            fn: c.fn as NonNullable<Field['compute']>['fn'],
            args: Array.isArray(c.args) ? c.args.filter((a) => typeof a === 'string').slice(0, 4) : [],
          }
      }
      return out
    })
    const sec: Section = { id: uniq(s.id, 's'), title: str(s.title, 100) ?? '구획', fields }
    const note = str(s.note)
    if (note) sec.note = note
    const showIf = cond(s.showIf)
    if (showIf) sec.showIf = showIf
    return sec
  })
  const t: Template = {
    schema: SCHEMA_VERSION,
    id: typeof o.id === 'string' && /^[\w-]{1,60}$/.test(o.id) ? o.id : newId('t'),
    name,
    sections,
  }
  for (const k of ['category', 'description', 'author', 'updatedAt'] as const) {
    const v = str(o[k], k === 'description' ? 500 : 100)
    if (v) t[k] = v
  }
  return t
}

export function parseTemplateJson(text: string): Template {
  if (text.length > MAX_JSON) throw new Error('서식 파일이 너무 큽니다.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('JSON 형식이 아닙니다.')
  }
  return normalizeTemplate(raw)
}

export function loadCustom(): Template[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    const out: Template[] = []
    for (const r of raw) {
      try {
        out.push(normalizeTemplate(r))
      } catch {
        /* 손상된 항목은 건너뜀 */
      }
    }
    return out
  } catch {
    return []
  }
}

export function saveCustom(list: Template[]): void {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function templateJson(t: Template): string {
  return JSON.stringify(t, null, 2)
}

// ── 링크 공유: 서식 JSON → deflate → base64url (서버 없이 URL 안에 서식을 담는다) ──

function b64urlEncode(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlDecode(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: TransformStream<Uint8Array, Uint8Array>): Promise<Uint8Array> {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await res.arrayBuffer())
}

export async function encodeShare(t: Template): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(t))
  if (typeof CompressionStream === 'undefined') return `j${b64urlEncode(bytes)}`
  return `z${b64urlEncode(await pipe(bytes, new CompressionStream('deflate-raw') as never))}`
}

export async function decodeShare(data: string): Promise<Template> {
  if (data.length > MAX_JSON) throw new Error('공유 링크가 너무 깁니다.')
  let bytes: Uint8Array
  try {
    bytes = b64urlDecode(data.slice(1))
    if (data[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw') as never)
    else if (data[0] !== 'j') throw new Error()
  } catch {
    throw new Error('공유 링크를 해석할 수 없습니다.')
  }
  const t = parseTemplateJson(new TextDecoder().decode(bytes))
  return { ...t, id: newId('t') }
}

export function shareUrl(encoded: string): string {
  return `${location.origin}${location.pathname}#/import/${encoded}`
}
