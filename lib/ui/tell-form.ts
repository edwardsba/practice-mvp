/**
 * A date or a person is picked, never typed, so nothing on the page hears a key.
 * This tells a form that listens for typing that its answers have changed.
 */
export function tellForm(input: HTMLInputElement | null) {
  input?.dispatchEvent(new Event("input", { bubbles: true }))
}

let focusTaken = false

/** One focus per refused save: the first empty required box gets it, whatever kind it is. */
export function focusFirstRefused(box: HTMLElement | null) {
  if (focusTaken) return
  focusTaken = true
  queueMicrotask(() => {
    focusTaken = false
  })
  box?.focus()
}
