import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * useApi(fetcher, deps)
 * Runs an async fetcher and tracks { data, loading, error }.
 * Re-runs whenever `deps` change. Ignores stale responses on unmount/re-run.
 */
export function useApi(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, loading: true, error: null }))
    Promise.resolve()
      .then(() => fetcherRef.current())
      .then((data) => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch((error) => {
        if (active) setState({ data: null, loading: false, error })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}

/**
 * useAsyncAction — for manual, progress-driven loads (e.g. season standings).
 */
export function useAsyncAction() {
  const [state, setState] = useState({ data: null, loading: false, error: null, progress: 0 })

  const run = useCallback(async (fn) => {
    setState({ data: null, loading: true, error: null, progress: 0 })
    try {
      const data = await fn((done, total) =>
        setState((s) => ({ ...s, progress: total ? done / total : 0 }))
      )
      setState({ data, loading: false, error: null, progress: 1 })
    } catch (error) {
      setState({ data: null, loading: false, error, progress: 0 })
    }
  }, [])

  return { ...state, run }
}
