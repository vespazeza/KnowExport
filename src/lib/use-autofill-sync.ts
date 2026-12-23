'use client'

import { useCallback } from 'react'

// Browser autofill on page load can set an input's value before React
// hydrates and attaches its listeners, so no input/change event ever
// fires and controlled state stays empty even though the field looks
// filled — a submit button gated on that state then stays wrongly
// disabled. The browser still applies its native `:-webkit-autofill`
// style, which globals.css hooks to a (visually inert) CSS animation, so
// a real `animationstart` DOM event fires independent of React's own
// event system. Read it with a native listener via a ref callback, not
// React's `onAnimationStart` prop — browsers deliver it the same either
// way, but jsdom's test environment never dispatches it through React's
// synthetic event system, only through real `addEventListener`.
export function useAutofillSync(setValue: (value: string) => void) {
  return useCallback(
    (node: HTMLInputElement | null) => {
      if (!node) return
      const handler = (e: AnimationEvent) => {
        if (e.animationName === 'onAutoFillStart') setValue(node.value)
      }
      node.addEventListener('animationstart', handler)
      return () => node.removeEventListener('animationstart', handler)
    },
    [setValue]
  )
}
