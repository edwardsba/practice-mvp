"use client"

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

type PlaceKind = "card" | "header"

type MessagePlaceValue = {
  kind: PlaceKind
  setMessage: (id: string, node: ReactNode | null) => void
}

const MessagePlaceContext = createContext<MessagePlaceValue | null>(null)
const CardCornerPlaceContext = createContext(false)

/** Where a card or a page header draws a message from its corner or action. */
export function MessagePlace({
  kind,
  children,
}: {
  kind: PlaceKind
  children: ReactNode
}) {
  const [messages, setMessages] = useState<Record<string, ReactNode>>({})
  const setMessage = useCallback((id: string, node: ReactNode | null) => {
    setMessages((current) => {
      if (node == null) {
        if (!(id in current)) return current
        const next = { ...current }
        delete next[id]
        return next
      }
      if (current[id] === node) return current
      return { ...current, [id]: node }
    })
  }, [])
  const value = useMemo(() => ({ kind, setMessage }), [kind, setMessage])
  return (
    <MessagePlaceContext.Provider value={value}>
      <MessageSlots messages={messages} kind={kind}>
        {children}
      </MessageSlots>
    </MessagePlaceContext.Provider>
  )
}

function MessageSlots({
  messages,
  kind,
  children,
}: {
  messages: Record<string, ReactNode>
  kind: PlaceKind
  children: ReactNode
}) {
  const nodes = Object.values(messages)
  return (
    <MessageSlotContext.Provider value={nodes.length > 0 ? nodes : null}>
      {children}
      {kind === "header" && nodes.length > 0 ? (
        <div className="mt-3 min-w-0 w-full" data-message-slot="header">
          {nodes.map((node, index) => (
            <div key={index}>{node}</div>
          ))}
        </div>
      ) : null}
    </MessageSlotContext.Provider>
  )
}

const MessageSlotContext = createContext<ReactNode[] | null>(null)

/** First line of a card or group body. Draws nothing when there is no message. */
export function MessageSlot() {
  const nodes = useContext(MessageSlotContext)
  if (!nodes || nodes.length === 0) return null
  return (
    <div className="min-w-0 w-full" data-message-slot="card">
      {nodes.map((node, index) => (
        <div key={index}>{node}</div>
      ))}
    </div>
  )
}

/** Marks the card corner, so a message from ☰ sits in the body. */
export function CardCornerPlace({ children }: { children: ReactNode }) {
  return <CardCornerPlaceContext.Provider value={true}>{children}</CardCornerPlaceContext.Provider>
}

/** Inside a pop-up, panel or full-size view, a message shows there, not on the page behind. */
export function NoMessagePlace({ children }: { children: ReactNode }) {
  return (
    <MessagePlaceContext.Provider value={null}>
      <MessageSlotContext.Provider value={null}>
        <CardCornerPlaceContext.Provider value={false}>{children}</CardCornerPlaceContext.Provider>
      </MessageSlotContext.Provider>
    </MessagePlaceContext.Provider>
  )
}

export function useMessagePlace(): MessagePlaceValue | null {
  return useContext(MessagePlaceContext)
}

export function useInCardCorner(): boolean {
  return useContext(CardCornerPlaceContext)
}

export function usePlacedMessage(
  node: ReactNode | null,
  place: boolean,
  key: string,
) {
  const messagePlace = useMessagePlace()
  const id = useId()
  useLayoutEffect(() => {
    if (!place || !messagePlace) return
    messagePlace.setMessage(id, node)
    return () => messagePlace.setMessage(id, null)
    // The node is rebuilt each render; `key` is the words and kind that matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, messagePlace, id, key])
}
