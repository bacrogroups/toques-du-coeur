import { useEffect, useRef, useState } from 'react'

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Animations déclenchées quand un élément entre dans l'écran, sans jamais retenir le défilement :
 * - [data-reveal] reçoit la classe "in" ;
 * - [data-play] joue son dessin une fois : chaque [data-range="a,b"] reçoit --t (0 → 1) sur sa tranche de temps.
 */
export function useMotion() {
  useEffect(() => {
    const reveals = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    const dessins = Array.from(document.querySelectorAll<HTMLElement>('[data-play]'))
    const pieces = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[data-range]')).map((it) => {
      const [a, b] = (it.dataset.range || '0,1').split(',').map(Number)
      return { it, a, b }
    })
    const poser = (ps: ReturnType<typeof pieces>, p: number) =>
      ps.forEach(({ it, a, b }) => it.style.setProperty('--t', clamp01((p - a) / (b - a)).toFixed(4)))

    if (reducedMotion() || !('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('in'))
      dessins.forEach((el) => poser(pieces(el), 1))
      return
    }

    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (!en.isIntersecting) return
        en.target.classList.add('in')
        io.unobserve(en.target)
      }),
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    )
    reveals.forEach((el) => io.observe(el))

    const rafs = new Set<number>()
    const jouer = (el: HTMLElement) => {
      const ps = pieces(el), debut = performance.now()
      const pas = (now: number) => {
        const p = clamp01((now - debut) / 2600)
        poser(ps, p)
        if (p < 1) { const id = requestAnimationFrame((n) => { rafs.delete(id); pas(n) }); rafs.add(id) }
      }
      pas(debut)
    }
    const ioDessins = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (!en.isIntersecting) return
        ioDessins.unobserve(en.target)
        jouer(en.target as HTMLElement)
      }),
      { threshold: 0.25 },
    )
    dessins.forEach((el) => ioDessins.observe(el))
    return () => { io.disconnect(); ioDessins.disconnect(); rafs.forEach(cancelAnimationFrame) }
  }, [])
}

/** Compteur animé déclenché à l'apparition. */
export function useCountUp(to: number, duration = 1600) {
  const ref = useRef<HTMLElement>(null)
  const [value, setValue] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window) || reducedMotion()) { setValue(to); return }
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration)
        setValue(Math.round(to * (1 - Math.pow(1 - p, 4))))
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [to, duration])
  return { ref, value }
}
