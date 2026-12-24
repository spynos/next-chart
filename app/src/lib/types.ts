// 서식(Template) 스키마 — 서식은 순수 데이터(JSON)이며 파일·링크로 공유할 수 있다.

export const SCHEMA_VERSION = 1

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'radio' // 단일 선택
  | 'checks' // 복수 선택
  | 'group' // 여러 하위 입력칸을 한 항목으로 묶음 (예: 산과력, 혈액검사)
  | 'computed' // 다른 항목으로부터 자동 계산

export type FieldWidth = 'full' | 'half' | 'third'

/** 표시 조건: 다른 항목의 값이 in에 포함되거나(notIn에 포함되지 않을 때) 표시 */
export interface Condition {
  field: string
  in?: string[]
  notIn?: string[]
}

export interface SubField {
  id: string
  label: string
  kind: 'text' | 'number' | 'date'
  unit?: string
}

export type ComputeFn = 'bmi' | 'age' | 'percent' | 'parity'

/** 자동 계산. args는 항목 id 또는 "묶음id.하위id" */
export interface Compute {
  fn: ComputeFn
  args: string[]
}

export interface Field {
  id: string
  code?: string // 예: R01 (연구용 항목 코드)
  label: string
  kind: FieldKind
  options?: string[]
  unit?: string
  placeholder?: string
  note?: string
  width?: FieldWidth
  /** 이 선택지가 선택되면 상세 입력칸을 함께 표시 (예: '있음', '기타') */
  detailOn?: string[]
  detailLabel?: string
  showIf?: Condition
  subfields?: SubField[]
  compute?: Compute
  /** text: 무작위 번호 생성 버튼 표시 */
  autoId?: boolean
  /** date: 오늘 날짜를 기본값으로 */
  defaultToday?: boolean
}

export interface Section {
  id: string
  title: string
  note?: string
  showIf?: Condition
  fields: Field[]
}

export interface Template {
  schema: number
  id: string
  name: string
  category?: string
  description?: string
  author?: string
  updatedAt?: string
  sections: Section[]
}

export type Value = string | string[] | Record<string, string>
export type Values = Record<string, Value | undefined>

export const detailKey = (fieldId: string) => `${fieldId}__detail`
