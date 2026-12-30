/**
 * A date or a person is picked, never typed, so nothing on the page hears a key.
 * This tells a form that listens for typing that its answers have changed.
 */
export function tellForm(input: HTMLInputElement | null) {
  input?.dispatchEvent(new Event("input", { bubbles: true }))
}
