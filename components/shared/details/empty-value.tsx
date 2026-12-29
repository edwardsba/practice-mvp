import { NONE_RECORDED, NOT_RECORDED } from "@/lib/ui/empty-words"

/**
 * Nothing recorded (DP-2). One detail: "Not recorded". A list: "None recorded".
 */
export function EmptyValue({ list = false }: { list?: boolean }) {
  return (
    <span className="text-sm font-normal italic text-muted-foreground">
      {list ? NONE_RECORDED : NOT_RECORDED}
    </span>
  )
}
