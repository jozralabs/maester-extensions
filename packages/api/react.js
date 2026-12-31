// @maester/api/react: hooks for an extension's React views, and mount(), which the build calls for a command's default export.
import { createElement, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { context as readContext, graph, onTheme, tenants as readTenants } from './index.js'

/** Runs a read and keeps its answer, its error and whether it is still loading. It reads again when deps change. */
export function usePromise(read, deps = []) {
  const [state, setState] = useState({ data: undefined, error: undefined, isLoading: true })
  const [round, setRound] = useState(0)
  useEffect(() => {
    let live = true
    setState((current) => ({ ...current, isLoading: true }))
    Promise.resolve()
      .then(read)
      .then(
        (data) => live && setState({ data, error: undefined, isLoading: false }),
        (error) => live && setState({ data: undefined, error: error instanceof Error ? error : new Error(String(error)), isLoading: false }),
      )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, round])
  return { ...state, reload: () => setRound((value) => value + 1) }
}

export const useContext = () => usePromise(readContext).data

export const useTenants = () => usePromise(readTenants)

/** A Graph read. Pass all: true for every page of a collection. */
export function useGraph(path, options = {}) {
  const { all, tenantId } = options
  return usePromise(() => (path ? (all ? graph.all(path, { tenantId }) : graph.get(path, { tenantId })) : undefined), [path, all, tenantId])
}

export function useTheme() {
  const [theme, setTheme] = useState({ dark: document.documentElement.dataset.theme === 'dark', colors: {} })
  useEffect(() => onTheme(setTheme), [])
  return theme
}

/** Renders a command's component into the page the build made for it. */
export function mount(Command) {
  const root = document.getElementById('root') ?? document.body.appendChild(document.createElement('div'))
  createRoot(root).render(createElement(Command))
}
