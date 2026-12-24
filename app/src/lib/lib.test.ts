import { describe, expect, it } from 'vitest'
import { compute, fieldText, visibleIds } from './engine'
import { toCsv, toText } from './export'
import { decodeShare, encodeShare, normalizeTemplate, parseTemplateJson } from './store'
import type { Values } from './types'
import { BUILTIN } from '@/templates'
import { infertilityInitial, infertilityVisit } from '@/templates/infertility'

describe('자동 계산', () => {
  it('BMI', () => {
    expect(compute({ fn: 'bmi', args: ['h', 'w'] }, { h: '160', w: '55' })).toBe('21.5')
    expect(compute({ fn: 'bmi', args: ['h', 'w'] }, { h: '160' })).toBeUndefined()
  })
  it('만 나이는 생일 전후를 구분한다', () => {
    expect(compute({ fn: 'age', args: ['b', 'd'] }, { b: '1990-06-15', d: '2026-06-14' })).toBe('35')
    expect(compute({ fn: 'age', args: ['b', 'd'] }, { b: '1990-06-15', d: '2026-06-15' })).toBe('36')
  })
  it('산과력으로 원발성/속발성 분류', () => {
    const c = { fn: 'parity' as const, args: ['o', '4'] }
    expect(compute(c, { o: { term: '0', preterm: '0', abortion: '0', living: '0' } })).toBe('원발성')
    expect(compute(c, { o: { term: '0', abortion: '1' } })).toBe('속발성')
    expect(compute(c, { o: { term: '0', preterm: '0' } })).toBeUndefined()
  })
  it('이행도', () => {
    expect(compute({ fn: 'percent', args: ['p.taken', 'p.dispensed'] }, { p: { taken: '27', dispensed: '30' } })).toBe('90')
  })
})

describe('표시 조건', () => {
  it('남성이면 부인과 검사 구획을 숨긴다', () => {
    expect(visibleIds(infertilityInitial, {}).has('usg')).toBe(true)
    expect(visibleIds(infertilityInitial, { sex: 'M' }).has('usg')).toBe(false)
  })
  it('조건부 항목은 선택에 따라 표시된다', () => {
    expect(visibleIds(infertilityInitial, {}).has('prev_tx_detail')).toBe(false)
    expect(visibleIds(infertilityInitial, { prev_tx: '있음' }).has('prev_tx_detail')).toBe(true)
    expect(visibleIds(infertilityVisit, { tx_types: ['침'] }).has('herb_name')).toBe(false)
    expect(visibleIds(infertilityVisit, { tx_types: ['침', '한약'] }).has('herb_name')).toBe(true)
  })
})

describe('내보내기', () => {
  const values: Values = {
    subject_no: 'NC-TEST0001',
    sex: 'F',
    height: '160',
    weight: '55',
    meds: '있음',
    meds__detail: '엽산',
    diseases: ['갑상선질환', '빈혈'],
    obstetric: { term: '0', preterm: '0', abortion: '1', living: '0' },
    prev_tx: '없음',
    prev_tx_detail: { iui: '2' }, // 숨겨진 항목의 값은 출력되지 않아야 한다
  }
  it('입력한 항목만 최소 서식 텍스트로 출력', () => {
    const text = toText(infertilityInitial, values, { showCodes: false, includeEmpty: false })
    expect(text).toContain('[난임 한의진료 · 초진]')
    expect(text).toContain('- BMI: 21.5 kg/m²')
    expect(text).toContain('- 현재복용약물: 있음 (약물: 엽산)')
    expect(text).toContain('- 현재질병: 갑상선질환, 빈혈')
    expect(text).toContain('- 산과력: 만삭임신 0, 조산 0, 유산 1, 생존자녀수 0')
    expect(text).toContain('- 난임 유형: 속발성')
    expect(text).not.toContain('인공수정')
    expect(text).not.toContain('부인과 검사')
  })
  it('코드 표시 옵션', () => {
    const text = toText(infertilityInitial, values, { showCodes: true, includeEmpty: false })
    expect(text).toContain('- (R10) BMI: 21.5 kg/m²')
  })
  it('CSV는 머리글과 값의 열 수가 같다', () => {
    const [head, row] = toCsv(infertilityInitial, values).replace('\uFEFF', '').trim().split('\r\n')
    expect(head.split(',').length).toBe(row.split(',').length)
    expect(head).toContain('R19 산과력_유산')
  })
  it('group 값 표시', () => {
    const f = infertilityInitial.sections.flatMap((s) => s.fields).find((x) => x.id === 'amh')!
    expect(fieldText(f, { amh: { date: '2026-01-02', value: '2.1' } })).toBe('검사일 2026-01-02, AMH 2.1 ng/mL')
  })
})

describe('서식 가져오기·공유', () => {
  it('기본 서식은 정규화해도 동일하다', () => {
    for (const t of BUILTIN) expect(normalizeTemplate(structuredClone(t))).toEqual(t)
  })
  it('항목 id가 서식 안에서 중복되지 않는다', () => {
    for (const t of BUILTIN) {
      const ids = t.sections.flatMap((s) => s.fields.map((f) => f.id))
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
  it('잘못된 입력은 거부하고 알 수 없는 속성은 버린다', () => {
    expect(() => parseTemplateJson('nope')).toThrow()
    expect(() => parseTemplateJson('{"sections":[]}')).toThrow()
    const t = parseTemplateJson(
      JSON.stringify({ name: 'x', evil: '<script>', sections: [{ title: 's', fields: [{ label: 'a', kind: 'weird', onClick: 1 }] }] }),
    )
    expect(t.sections[0].fields[0].kind).toBe('text')
    expect(JSON.stringify(t)).not.toContain('evil')
    expect(JSON.stringify(t)).not.toContain('onClick')
  })
  it('공유 링크 왕복', async () => {
    const back = await decodeShare(await encodeShare(infertilityVisit))
    expect({ ...back, id: infertilityVisit.id }).toEqual(infertilityVisit)
  })
})
