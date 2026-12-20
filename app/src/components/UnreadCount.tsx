const MAX_SHOWN = 9

export function UnreadCount({ unread }: { unread: number | undefined }) {
  if (!unread) return null
  return (
    <span className="count" aria-hidden="true">
      {unread > MAX_SHOWN ? `${MAX_SHOWN}+` : unread}
    </span>
  )
}
