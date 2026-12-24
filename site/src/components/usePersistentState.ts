import { useEffect, useRef, useState } from 'react'

/** localStorage-backed state; SSR-safe, with validation and visible storage failures. */
export function usePersistentState<T>(key: string, initial: T, parse: (raw: string) => T): [T, React.Dispatch<React.SetStateAction<T>>, boolean, string] {
  const [value, setValue] = useState<T>(initial)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const persisted = useRef(initial)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) {
        const restored = parse(raw)
        persisted.current = restored
        setValue(restored)
      }
    } catch {
      setError('Saved invoice could not be loaded. A blank invoice is shown; the stored copy is unchanged until you edit or import. Export your work if browser storage is unavailable.')
    }
    setLoaded(true)
  }, [key, parse])

  useEffect(() => {
    if (!loaded || value === persisted.current) return
    try {
      localStorage.setItem(key, JSON.stringify(value))
      persisted.current = value
      setError('')
    } catch {
      setError('Changes are not saved in this browser. Export JSON to keep your work.')
    }
  }, [key, value, loaded])

  return [value, setValue, loaded, error]
}
