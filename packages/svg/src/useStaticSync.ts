import { useEffect, useRef } from 'react'

/**
 * Write a static prop that changes after mount to its shared value, because
 * the shared value overrides the prop. A key that `initial` or `animate` set
 * once stays with the animation, as in the core primitives.
 *
 * `signature` is the value of the prop, or a string of it when the value has
 * more than one part.
 */
export function useStaticSync(
  signature: string | number | undefined,
  driven: boolean,
  write: () => void,
): void {
  const everDrivenRef = useRef(false)
  const lastRef = useRef(signature)

  useEffect(() => {
    if (driven) everDrivenRef.current = true
    if (signature === lastRef.current) return
    lastRef.current = signature
    if (signature !== undefined && !everDrivenRef.current) write()
  })
}
