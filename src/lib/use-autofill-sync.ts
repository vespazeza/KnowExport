'use client'

import { useCallback } from 'react'

// Browser autofill can set an input's value without ever going through
// React's controlled-input machinery, leaving state empty even though the
// field looks filled — a submit button gated on that state then stays
// wrongly disabled. Two distinct gaps, covered two ways:
//
// 1. The browser can write the autofilled value into the server-rendered
//    HTML before React finishes hydrating, so no input/change event (and,
//    depending on browser/timing, not even a CSS animation event) ever
//    fires — the node just already has the value by the time this ref
//    callback runs. Reading it immediately on attach needs no event.
// 2. An autofill the user triggers later (e.g. picking a saved-password
//    suggestion mid-session) does fire a real event: the browser applies
//    its native `:-webkit-autofill` style, which globals.css hooks to a
//    (visually inert) CSS animation, producing a real `animationstart` DOM
//    event independent of React's own event system.
//
// Listened to via a native listener on a ref callback, not React's
// `onAnimationStart` prop — browsers deliver the animation event the same
// either way, but jsdom's test environment never dispatches it through
// React's synthetic event system, only through real `addEventListener`.
export function useAutofillSync(setValue: (value: string) => void) {
  return useCallback(
    (node: HTMLInputElement | null) => {
      if (!node) return

      if (node.value) setValue(node.value)

      const handler = (e: AnimationEvent) => {
        if (e.animationName === 'onAutoFillStart') setValue(node.value)
      }
      node.addEventListener('animationstart', handler)
      return () => node.removeEventListener('animationstart', handler)
    },
    [setValue]
  )
}
