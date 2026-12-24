import type { Template } from '@/lib/types'
import { infertilityFollowUp, infertilityInitial, infertilityVisit } from './infertility'

/** 기본 제공 서식. 수정하려면 복제해서 "내 서식"으로 만든다. */
export const BUILTIN: Template[] = [infertilityInitial, infertilityVisit, infertilityFollowUp]

export const isBuiltin = (id: string) => BUILTIN.some((t) => t.id === id)
