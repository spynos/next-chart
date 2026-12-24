import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadCustom, saveCustom } from '@/lib/store'
import type { Template } from '@/lib/types'
import { BUILTIN } from '@/templates'
import Home from '@/pages/Home'
import Fill from '@/pages/Fill'
import Builder from '@/pages/Builder'
import ImportShared from '@/pages/ImportShared'

export type Route =
  | { page: 'home' }
  | { page: 'fill'; id: string }
  | { page: 'edit'; id: string }
  | { page: 'import'; data: string }

function parseHash(): Route {
  const [, page, ...rest] = location.hash.replace(/^#/, '').split('/')
  const arg = rest.join('/')
  if (page === 'fill' && arg) return { page: 'fill', id: decodeURIComponent(arg) }
  if (page === 'edit' && arg) return { page: 'edit', id: decodeURIComponent(arg) }
  if (page === 'import' && arg) return { page: 'import', data: arg }
  return { page: 'home' }
}

export function go(path: string): void {
  location.hash = path
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseHash)
  const [custom, setCustom] = useState<Template[]>(loadCustom)
  // 링크로 받아 저장하지 않고 한 번만 쓰는 서식
  const [temp, setTemp] = useState<Template | null>(null)

  useEffect(() => {
    const on = () => {
      setRoute(parseHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const updateCustom = useCallback((next: Template[]) => {
    setCustom(next)
    saveCustom(next)
  }, [])

  const upsert = useCallback(
    (t: Template) => {
      const stamped = { ...t, updatedAt: new Date().toISOString().slice(0, 10) }
      const exists = custom.some((c) => c.id === t.id)
      updateCustom(exists ? custom.map((c) => (c.id === t.id ? stamped : c)) : [...custom, stamped])
    },
    [custom, updateCustom],
  )

  const find = useMemo(
    () => (id: string) =>
      BUILTIN.find((t) => t.id === id) ?? custom.find((t) => t.id === id) ?? (temp?.id === id ? temp : undefined),
    [custom, temp],
  )

  let body
  if (route.page === 'fill') {
    const t = find(route.id)
    body = t ? <Fill key={t.id} template={t} /> : <Missing />
  } else if (route.page === 'edit') {
    const t = custom.find((c) => c.id === route.id)
    body = t ? <Builder key={t.id} template={t} onSave={upsert} /> : <Missing />
  } else if (route.page === 'import') {
    body = <ImportShared key={route.data} data={route.data} onSave={upsert} onUseOnce={setTemp} />
  } else {
    body = <Home custom={custom} onChange={updateCustom} onAdd={upsert} />
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="brand-mark">N</span>
          <span>NextChart</span>
          <span className="brand-sub">진료기록 작성 도우미</span>
        </a>
        <span className="privacy-chip" title="입력한 진료기록은 서버나 브라우저에 저장되지 않습니다.">
          기록 저장 안 함 · 브라우저에서만 처리
        </span>
      </header>
      <main className="main">{body}</main>
      <footer className="footer">
        NextChart는 진료기록 작성을 돕는 도구입니다. 진료기록의 보관·관리는 사용 중인 전자차트에서 하세요. ·{' '}
        <a href="https://github.com/spynos/next-chart" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </div>
  )
}

function Missing() {
  return (
    <div className="empty">
      <p>서식을 찾을 수 없습니다.</p>
      <a className="btn" href="#/">
        서식 목록으로
      </a>
    </div>
  )
}
