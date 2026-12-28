/**
 * DT-8: where the open picker goes. Under the box, the box's width (at least
 * 288 px, at most 360 px), never past the screen's edge. Above when there's no
 * room below. With room for neither, the owner scrolls the box into view and
 * asks again; if it still doesn't fit, the picker sits inside the screen and
 * scrolls inside itself.
 */

export const PICKER_EDGE_PX = 8
export const PICKER_GAP_PX = 4
export const PICKER_MIN_WIDTH_PX = 288
export const PICKER_MAX_WIDTH_PX = 360

export type BoxRect = { top: number; bottom: number; left: number; width: number }
export type Screen = { width: number; height: number }
export type PickerPlace = {
  top: number
  left: number
  /** Distance from the screen's right edge, so the picker is placed without setting a width. */
  right: number
  width: number
  maxHeight: number
  side: "below" | "above" | "neither"
}

export function placePicker(box: BoxRect, pickerHeight: number, screen: Screen): PickerPlace {
  const room = Math.max(0, screen.width - PICKER_EDGE_PX * 2)
  const width = Math.min(Math.max(box.width, PICKER_MIN_WIDTH_PX), PICKER_MAX_WIDTH_PX, room)
  const left = Math.min(Math.max(box.left, PICKER_EDGE_PX), screen.width - PICKER_EDGE_PX - width)
  const right = screen.width - left - width
  const below = screen.height - box.bottom - PICKER_GAP_PX - PICKER_EDGE_PX
  const above = box.top - PICKER_GAP_PX - PICKER_EDGE_PX
  const maxHeight = Math.max(0, screen.height - PICKER_EDGE_PX * 2)
  if (pickerHeight <= below) {
    return { top: box.bottom + PICKER_GAP_PX, left, right, width, maxHeight: below, side: "below" }
  }
  if (pickerHeight <= above) {
    return { top: box.top - PICKER_GAP_PX - pickerHeight, left, right, width, maxHeight: above, side: "above" }
  }
  const top = Math.max(PICKER_EDGE_PX, Math.min(box.bottom + PICKER_GAP_PX, screen.height - PICKER_EDGE_PX - pickerHeight))
  return { top, left, right, width, maxHeight, side: "neither" }
}
