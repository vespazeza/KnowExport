import { renderHook } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { useAutofillSync } from '@/lib/use-autofill-sync'

function fakeInput(value: string): HTMLInputElement {
  const input = document.createElement('input')
  input.value = value
  return input
}

describe('useAutofillSync', () => {
  test('syncs immediately when the node already has a non-empty value the moment the ref attaches', () => {
    // This is the actual shape of the bug report: the browser can write an
    // autofilled value into the server-rendered HTML before React finishes
    // hydrating, so by the time the ref callback runs no input/change (and,
    // on some browsers/timings, not even an animationstart) ever fires —
    // the node simply already has the value. Reading it the moment the ref
    // attaches needs no event at all.
    const setValue = vi.fn()
    const { result } = renderHook(() => useAutofillSync(setValue))

    result.current(fakeInput('autofilled@gmail.com'))

    expect(setValue).toHaveBeenCalledWith('autofilled@gmail.com')
  })

  test('does not call setValue for a node that mounts empty', () => {
    const setValue = vi.fn()
    const { result } = renderHook(() => useAutofillSync(setValue))

    result.current(fakeInput(''))

    expect(setValue).not.toHaveBeenCalled()
  })

  test('resyncs on a later animationstart (an autofill suggestion picked after mount)', () => {
    const setValue = vi.fn()
    const { result } = renderHook(() => useAutofillSync(setValue))

    const input = fakeInput('')
    result.current(input)
    setValue.mockClear()

    input.value = 'picked-later@gmail.com'
    const event = new Event('animationstart', { bubbles: true })
    Object.defineProperty(event, 'animationName', { value: 'onAutoFillStart' })
    input.dispatchEvent(event)

    expect(setValue).toHaveBeenCalledWith('picked-later@gmail.com')
  })
})
