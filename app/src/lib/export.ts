// 내보내기: 최소 서식 텍스트(진료메모용) · CSV · JSON
import { allFields, computedValue, detailOpen, fieldText, visibleIds } from './engine'
import { detailKey, type Template, type Values } from './types'

export interface TextOptions {
  showCodes: boolean
  includeEmpty: boolean
}

/** 어떤 전자차트의 메모란(textarea)에도 붙여넣을 수 있는 평문 */
export function toText(t: Template, values: Values, opt: TextOptions): string {
  const visible = visibleIds(t, values)
  const lines: string[] = [`[${t.name}]`]
  for (const s of t.sections) {
    const rows: string[] = []
    for (const f of s.fields) {
      if (!visible.has(f.id)) continue
      const text = fieldText(f, values)
      if (text === '' && !opt.includeEmpty) continue
      const code = opt.showCodes && f.code ? `(${f.code}) ` : ''
      if (f.kind === 'textarea' && text.includes('\n')) {
        rows.push(`- ${code}${f.label}:`)
        for (const l of text.split('\n')) rows.push(`  ${l}`)
      } else {
        rows.push(`- ${code}${f.label}: ${text}`)
      }
    }
    if (rows.length === 0) continue
    lines.push('', `■ ${s.title}`, ...rows)
  }
  return lines.join('\n')
}

interface Cell {
  header: string
  value: string
}

/** 한 건의 기록을 열(항목) 단위로 펼친다. 숨겨진 항목은 빈 값. */
export function toCells(t: Template, values: Values): Cell[] {
  const visible = visibleIds(t, values)
  const cells: Cell[] = []
  for (const f of allFields(t)) {
    const show = visible.has(f.id)
    const head = f.code ? `${f.code} ${f.label}` : f.label
    if (f.kind === 'group') {
      const v = values[f.id]
      const g = v && typeof v === 'object' && !Array.isArray(v) ? v : {}
      for (const s of f.subfields ?? [])
        cells.push({ header: `${head}_${s.label}`, value: show ? (g[s.id] ?? '').trim() : '' })
    } else if (f.kind === 'computed') {
      cells.push({ header: head, value: show ? computedValue(f, values).value.trim() : '' })
    } else {
      const v = values[f.id]
      const s = Array.isArray(v) ? v.join('; ') : typeof v === 'string' ? v.trim() : ''
      cells.push({ header: head, value: show ? s : '' })
    }
    if (f.detailOn?.length) {
      const d = values[detailKey(f.id)]
      cells.push({
        header: `${head}_${f.detailLabel || '상세'}`,
        value: show && detailOpen(f, values) && typeof d === 'string' ? d.trim() : '',
      })
    }
  }
  return cells
}

// 스프레드시트가 수식으로 해석하지 않도록 방어한 뒤 CSV 이스케이프
function csvCell(s: string): string {
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** 머리글 1행 + 값 1행 (엑셀 한글 호환을 위해 BOM 포함) */
export function toCsv(t: Template, values: Values): string {
  const cells = toCells(t, values)
  return (
    '\uFEFF' +
    cells.map((c) => csvCell(c.header)).join(',') +
    '\r\n' +
    cells.map((c) => csvCell(c.value)).join(',') +
    '\r\n'
  )
}

export function toJson(t: Template, values: Values): string {
  const record: Record<string, string> = {}
  for (const c of toCells(t, values)) record[c.header] = c.value
  return JSON.stringify({ template: { id: t.id, name: t.name }, record }, null, 2)
}

export function download(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 구형 브라우저·비보안 컨텍스트 대체 경로
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'nextchart'
}
