import { useEffect, useState, type RefObject } from 'react'

/** Extra rows and columns drawn beyond the edges, so scrolling doesn't show gaps */
const SPARE = 5

/** The numbers of the rows or columns in view */
export function visible(scroll: number, length: number, size: number, count: number): number[] {
  const first = Math.max(0, Math.floor(scroll / size) - SPARE)
  const last = Math.min(count - 1, Math.ceil((scroll + length) / size) + SPARE)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
}

/** Which part of a scrolling element is in view, kept up to date */
export function useView(scroller: RefObject<HTMLElement | null>) {
  const [view, setView] = useState({ left: 0, top: 0, width: 0, height: 0 })
  useEffect(() => {
    const element = scroller.current!
    const update = () =>
      setView({
        left: element.scrollLeft,
        top: element.scrollTop,
        width: element.clientWidth,
        height: element.clientHeight,
      })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll', update)
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', update)
    }
  }, [scroller])
  return view
}
