// 난임 한의진료 서식 — 「난임치료 연구용 최소 수집항목 정의서」(R01~R34) 기반.
// 정의서에서 이상반응 항목의 코드가 치료 항목(R27~R29)과 중복되어, 이상반응은 AE1~AE3으로 구분했다.
import { SCHEMA_VERSION, type Field, type Section, type SubField, type Template } from '@/lib/types'

const CATEGORY = '난임 한의진료'

const subjectNo = (): Field => ({
  id: 'subject_no',
  code: 'R01',
  label: '연구대상자번호',
  kind: 'text',
  width: 'half',
  autoId: true,
  note: '개인식별정보 대신 사용하는 고유번호. 초진 때 생성한 번호를 이후 기록에도 동일하게 입력',
})

const siteNo = (): Field => ({
  id: 'site_no',
  code: 'R02',
  label: '참여기관번호',
  kind: 'text',
  width: 'half',
  placeholder: '등록된 기관코드',
})

const bloodSubfields = (): SubField[] => [
  { id: 'date', label: '검사일', kind: 'date' },
  { id: 'wbc', label: 'WBC', kind: 'number', unit: '10³/μL' },
  { id: 'hb', label: 'Hb', kind: 'number', unit: 'g/dL' },
  { id: 'cr', label: 'Cr', kind: 'number', unit: 'mg/dL' },
  { id: 'bun', label: 'BUN', kind: 'number', unit: 'mg/dL' },
  { id: 'ast', label: 'AST', kind: 'number', unit: 'U/L' },
  { id: 'alt', label: 'ALT', kind: 'number', unit: 'U/L' },
  { id: 'alp', label: 'ALP', kind: 'number', unit: 'U/L' },
  { id: 'ggt', label: 'r-GTP', kind: 'number', unit: 'U/L' },
]

const adverseSection = (note: string): Section => ({
  id: 'adverse',
  title: '이상반응',
  note,
  fields: [
    { id: 'ae_yn', code: 'AE1', label: '이상반응 여부', kind: 'radio', options: ['없음', '있음'] },
    {
      id: 'ae_items',
      code: 'AE2',
      label: '이상반응 내용',
      kind: 'checks',
      options: ['소화불량', '설사', '두근거림', '구역', '두통', '피로감', '생리불순', '기타'],
      detailOn: ['기타'],
      detailLabel: '기타 내용',
      showIf: { field: 'ae_yn', in: ['있음'] },
    },
    {
      id: 'ae_action',
      code: 'AE3',
      label: '이상반응에 따른 치료 변경',
      kind: 'radio',
      options: ['없음', '감량 또는 횟수감소', '일시중단', '영구중단', '기타', '해당 없음'],
      detailOn: ['기타'],
      detailLabel: '기타 내용',
      showIf: { field: 'ae_yn', in: ['있음'] },
    },
  ],
})

export const infertilityInitial: Template = {
  schema: SCHEMA_VERSION,
  id: 'builtin-infertility-initial',
  name: '난임 한의진료 · 초진',
  category: CATEGORY,
  description: '초진일에 1회 작성. 등록·기초정보·부인과 검사·사전 혈액검사·난임 관련 정보 (R01~R24)',
  author: 'NextChart',
  sections: [
    {
      id: 'reg',
      title: '등록',
      fields: [
        subjectNo(),
        siteNo(),
        { id: 'visit_date', label: '초진일', kind: 'date', width: 'third', defaultToday: true },
        { id: 'consent_date', code: 'R03', label: '연구동의일', kind: 'date', width: 'third', note: '서면 또는 전자동의 완료일' },
        { id: 'sex', code: 'R05', label: '대상자의 성별', kind: 'radio', options: ['F', 'M'], width: 'third' },
        { id: 'birth', code: 'R04', label: '대상자의 생년월일', kind: 'date', width: 'half' },
        { id: 'spouse_birth', code: 'R06', label: '배우자의 생년월일', kind: 'date', width: 'half' },
      ],
    },
    {
      id: 'base',
      title: '기초정보',
      fields: [
        {
          id: 'age',
          code: 'R07',
          label: '치료 시작 시 연령',
          kind: 'computed',
          unit: '세',
          width: 'third',
          compute: { fn: 'age', args: ['birth', 'visit_date'] },
          note: '만 나이. 생년월일·초진일 입력 시 자동 계산',
        },
        { id: 'height', code: 'R08', label: '키', kind: 'number', unit: 'cm', width: 'third' },
        { id: 'weight', code: 'R09', label: '체중', kind: 'number', unit: 'kg', width: 'third' },
        {
          id: 'bmi',
          code: 'R10',
          label: 'BMI',
          kind: 'computed',
          unit: 'kg/m²',
          width: 'third',
          compute: { fn: 'bmi', args: ['height', 'weight'] },
          note: '키·체중 입력 시 자동 계산',
        },
        { id: 'smoking', code: 'R11', label: '현재 흡연', kind: 'radio', options: ['아니오', '예'], width: 'third' },
        {
          id: 'diseases',
          code: 'R12',
          label: '현재질병',
          kind: 'checks',
          options: ['없음', '고혈압', '고지혈증', '당뇨병', '갑상선질환', '자궁근종', '자궁선근증', '다낭성난소증후군', '난소낭종', '부인관련암', '빈혈', '기타'],
          detailOn: ['기타'],
          detailLabel: '기타 질병',
        },
        {
          id: 'meds',
          code: 'R13',
          label: '현재복용약물',
          kind: 'radio',
          options: ['없음', '있음'],
          detailOn: ['있음'],
          detailLabel: '약물',
        },
      ],
    },
    {
      id: 'gyn',
      title: '부인과 검사',
      showIf: { field: 'sex', notIn: ['M'] },
      fields: [
        {
          id: 'usg',
          code: 'R14',
          label: '초음파 검사',
          kind: 'radio',
          options: ['없음', '있음'],
          detailOn: ['있음'],
          detailLabel: '진단명',
        },
        {
          id: 'amh',
          code: 'R15',
          label: '호르몬검사 (AMH)',
          kind: 'group',
          subfields: [
            { id: 'date', label: '검사일', kind: 'date' },
            { id: 'value', label: 'AMH', kind: 'number', unit: 'ng/mL' },
          ],
        },
        { id: 'hsg', code: 'R16', label: '난관조영술', kind: 'radio', options: ['정상', '한쪽폐쇄', '양쪽폐쇄'] },
      ],
    },
    {
      id: 'safety',
      title: '안전성 검사',
      fields: [
        { id: 'blood', code: 'R17', label: '사전 혈액검사', kind: 'group', subfields: bloodSubfields(), note: '안전성 평가용' },
      ],
    },
    {
      id: 'infertility',
      title: '난임 관련 정보',
      fields: [
        { id: 'duration', code: 'R18', label: '난임기간', kind: 'number', unit: '개월', width: 'third' },
        {
          id: 'obstetric',
          code: 'R19',
          label: '산과력',
          kind: 'group',
          subfields: [
            { id: 'term', label: '만삭임신', kind: 'number' },
            { id: 'preterm', label: '조산', kind: 'number' },
            { id: 'abortion', label: '유산', kind: 'number' },
            { id: 'living', label: '생존자녀수', kind: 'number' },
          ],
        },
        {
          id: 'inf_type',
          code: 'R22',
          label: '난임 유형',
          kind: 'computed',
          width: 'third',
          compute: { fn: 'parity', args: ['obstetric', '4'] },
          note: '산과력 기준 자동 분류 (모두 0 → 원발성, 하나라도 1 이상 → 속발성)',
        },
        { id: 'prev_tx', code: 'R20', label: '이전 난임 치료 경험', kind: 'radio', options: ['없음', '있음'] },
        {
          id: 'prev_tx_detail',
          code: 'R21',
          label: '이전 난임 치료 종류와 횟수',
          kind: 'group',
          showIf: { field: 'prev_tx', in: ['있음'] },
          subfields: [
            { id: 'iui', label: '인공수정', kind: 'number', unit: '회' },
            { id: 'ivf', label: '체외수정술', kind: 'number', unit: '회' },
            { id: 'oi', label: '배란유도제', kind: 'number', unit: '회' },
          ],
          note: '해당하는 치료에만 횟수 입력',
        },
        { id: 'cause', code: 'R23', label: '난임 원인', kind: 'radio', options: ['여성요인', '남성요인', '복합요인', '원인불명'] },
        {
          id: 'female_factor',
          code: 'R24',
          label: '여성 요인 세부',
          kind: 'checks',
          options: ['배란장애', '난관요인', '자궁요인', '자궁경부요인', '면역학적 원인'],
          showIf: { field: 'cause', in: ['여성요인', '복합요인'] },
        },
      ],
    },
  ],
}

const txDetail = (id: string, type: string, label: string, placeholder?: string): Field => ({
  id,
  label,
  kind: 'text',
  placeholder,
  showIf: { field: 'tx_types', in: [type] },
})

export const infertilityVisit: Template = {
  schema: SCHEMA_VERSION,
  id: 'builtin-infertility-visit',
  name: '난임 한의진료 · 치료(매 방문)',
  category: CATEGORY,
  description: '치료할 때마다 작성. 치료 내용·이행도·의과 시술 병행·이상반응 (R25~R29, AE1~AE3)',
  author: 'NextChart',
  sections: [
    {
      id: 'reg',
      title: '등록',
      fields: [subjectNo(), { id: 'visit_date', code: 'R25', label: '기관 방문일', kind: 'date', width: 'half', defaultToday: true }],
    },
    {
      id: 'tx',
      title: '치료',
      fields: [
        { id: 'tx_types', code: 'R26', label: '치료 유형', kind: 'checks', options: ['한약', '침', '뜸', '약침', '부항', '기타'] },
        txDetail('herb_name', '한약', '한약 치료 내역 (한약명)'),
        txDetail('acu_detail', '침', '침 치료 내역', '예: 관원·삼음교'),
        txDetail('moxa_detail', '뜸', '뜸 치료 내역'),
        txDetail('pharma_detail', '약침', '약침 치료 내역', '약침 종류·부위'),
        txDetail('cupping_detail', '부항', '부항 치료 내역'),
        txDetail('etc_detail', '기타', '기타 치료 내역'),
      ],
    },
    {
      id: 'adherence',
      title: '치료 이행도',
      note: '이전 치료 시 처방받은 약물의 복용량 확인',
      fields: [
        {
          id: 'packs',
          code: 'R28',
          label: '약물 복용량',
          kind: 'group',
          width: 'half',
          subfields: [
            { id: 'taken', label: '복용팩수', kind: 'number', unit: '팩' },
            { id: 'dispensed', label: '조제팩수', kind: 'number', unit: '팩' },
          ],
        },
        {
          id: 'adherence_pct',
          label: '이행도',
          kind: 'computed',
          unit: '%',
          width: 'half',
          compute: { fn: 'percent', args: ['packs.taken', 'packs.dispensed'] },
          note: '복용팩수 ÷ 조제팩수 × 100 (자동 계산)',
        },
      ],
    },
    {
      id: 'art',
      title: '의과 시술 병행',
      fields: [
        { id: 'art_yn', code: 'R29', label: '의과 시술 병행 여부', kind: 'radio', options: ['없음', '있음'] },
        { id: 'art_kind', label: '병행 시술', kind: 'checks', options: ['인공수정', '시험관시술'], showIf: { field: 'art_yn', in: ['있음'] } },
      ],
    },
    adverseSection('가능하면 치료마다 확인'),
    { id: 'memo', title: '메모', fields: [{ id: 'memo', label: '진료 메모', kind: 'textarea' }] },
  ],
}

export const infertilityFollowUp: Template = {
  schema: SCHEMA_VERSION,
  id: 'builtin-infertility-followup',
  name: '난임 한의진료 · 추적검사',
  category: CATEGORY,
  description: '치료 종료 2주 후 작성. 추적상태·임신 여부·혈액검사·이상반응 (R30~R34, AE1~AE3)',
  author: 'NextChart',
  sections: [
    {
      id: 'follow',
      title: '추적',
      fields: [
        subjectNo(),
        { id: 'fu_status', code: 'R30', label: '추적상태', kind: 'radio', options: ['완료', '연락 불가'], width: 'half' },
        { id: 'fu_date', label: '추적일', kind: 'date', width: 'half', defaultToday: true },
      ],
    },
    {
      id: 'efficacy',
      title: '유효성',
      showIf: { field: 'fu_status', notIn: ['연락 불가'] },
      fields: [
        { id: 'pregnant', code: 'R31', label: '치료 시작 후 임신 여부', kind: 'radio', options: ['아니오', '예', '확인되지 않음'] },
        { id: 'preg_weeks', code: 'R32', label: '추적 검사 시 임신 주수', kind: 'number', unit: '주', width: 'half', showIf: { field: 'pregnant', in: ['예'] } },
        {
          id: 'outcome',
          code: 'R33',
          label: '최종 생아출산 상태',
          kind: 'radio',
          options: ['생아출산', '유산', '임신 중', '추적실패'],
          showIf: { field: 'pregnant', in: ['예'] },
        },
      ],
    },
    {
      id: 'safety',
      title: '안전성',
      showIf: { field: 'fu_status', notIn: ['연락 불가'] },
      fields: [{ id: 'blood', code: 'R34', label: '혈액검사', kind: 'group', subfields: bloodSubfields(), note: '사전 혈액검사와 동일 항목' }],
    },
    { ...adverseSection('치료마다 확인하지 못한 경우 추적검사 시 1회 확인'), showIf: { field: 'fu_status', notIn: ['연락 불가'] } },
    { id: 'memo', title: '메모', fields: [{ id: 'memo', label: '메모', kind: 'textarea' }] },
  ],
}
