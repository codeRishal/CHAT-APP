import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from './Avatar'
import { api, imageTypes, readImage, socket } from './chatApi'

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function mergeMessages(current, incoming) {
  const byId = new Map(current.map(message => [message._id, message]))
  for (const message of incoming) byId.set(message._id, message)
  return [...byId.values()].sort((first, second) => first._id.localeCompare(second._id))
}

export function Conversation({ contact, user, online, onBack, onError, onLatest }) {
  const contactId = contact._id
  const userId = user._id
  const path = `/messages/${contactId}`
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [hasOlder, setHasOlder] = useState(false)
  const [olderBusy, setOlderBusy] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [loadVersion, setLoadVersion] = useState(0)
  const [text, setText] = useState('')
  const [image, setImage] = useState('')
  const [reading, setReading] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const newest = useRef('')
  const list = useRef(null)
  const composer = useRef(null)
  const follow = useRef(true)
  const beforePrepend = useRef(null)

  useEffect(() => {
    const request = new AbortController()
    const { signal } = request

    function receive(batch) {
      for (const message of batch) if (message._id > newest.current) newest.current = message._id
      setMessages(current => mergeMessages(current, batch))
    }

    function onMessage(message) {
      const isThisConversation = message.senderId === userId && message.recipientId === contactId ||
        message.senderId === contactId && message.recipientId === userId
      if (isThisConversation) receive([message])
    }

    async function loadLatest() {
      try {
        const result = await api(path, { signal })
        receive(result.messages)
        setHasOlder(result.hasMore)
        setHistoryError('')
      } catch (error) {
        if (signal.aborted) return
        onError(error)
        setHistoryError(error.message)
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }

    async function reconnect() {
      let cursor = newest.current
      if (!cursor) return loadLatest()

      try {
        let hasMore
        do {
          const result = await api(`${path}?after=${cursor}`, { signal })
          receive(result.messages)
          cursor = result.messages.at(-1)?._id ?? cursor
          hasMore = result.hasMore
        } while (hasMore)
        setHistoryError('')
      } catch (error) {
        if (signal.aborted) return
        onError(error)
        setHistoryError(error.message)
      }
    }

    socket.on('message', onMessage)
    socket.on('connect', reconnect)
    loadLatest()

    return () => {
      request.abort()
      socket.off('message', onMessage)
      socket.off('connect', reconnect)
    }
  }, [contactId, userId, path, loadVersion, onError])

  const firstId = messages[0]?._id
  const lastId = messages.at(-1)?._id
  useLayoutEffect(() => {
    const viewport = list.current
    if (beforePrepend.current) {
      const { height, top } = beforePrepend.current
      viewport.scrollTop = top + viewport.scrollHeight - height
      beforePrepend.current = null
    } else if (follow.current) {
      viewport.scrollTop = viewport.scrollHeight
    }
  }, [firstId, lastId])

  async function loadOlder() {
    setOlderBusy(true)
    setHistoryError('')
    try {
      const result = await api(`${path}?before=${firstId}`)
      if (list.current && result.messages.length) {
        beforePrepend.current = { height: list.current.scrollHeight, top: list.current.scrollTop }
      }
      setMessages(current => mergeMessages(current, result.messages))
      setHasOlder(result.hasMore)
    } catch (error) {
      onError(error)
      setHistoryError(error.message)
    } finally {
      setOlderBusy(false)
    }
  }

  async function selectImage(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setReading(true)
    setSendError('')
    try {
      setImage(await readImage(file))
    } catch (error) {
      setSendError(error.message)
    } finally {
      setReading(false)
    }
  }

  async function send(event) {
    event.preventDefault()
    if (sending || reading || (!text.trim() && !image)) return
    setSending(true)
    setSendError('')
    try {
      follow.current = true
      const message = await api(path, { method: 'POST', body: { text, image: image || undefined } })
      if (message._id > newest.current) newest.current = message._id
      setMessages(current => mergeMessages(current, [message]))
      onLatest(message)
      setText('')
      setImage('')
    } catch (error) {
      onError(error)
      setSendError(error.message)
    } finally {
      setSending(false)
      requestAnimationFrame(() => composer.current?.focus())
    }
  }

  return (
    <section className="conversation" aria-labelledby="conversation-title">
      <header className="conversation-header">
        <button className="secondary back-button" type="button" onClick={onBack}>← Chats</button>
        <Avatar person={contact} online={online} />
        <div>
          <h2 id="conversation-title">{contact.fullName}</h2>
          <p className={online ? 'is-online' : 'muted'}>{online ? 'Online' : 'Offline'}</p>
        </div>
      </header>

      <div className="message-list" ref={list} role="log" aria-label="Messages" onScroll={event => {
        const viewport = event.currentTarget
        follow.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 72
      }}>
        {hasOlder && <button type="button" className="secondary older-button" onClick={loadOlder} disabled={olderBusy}>{olderBusy ? 'Loading…' : 'Load earlier messages'}</button>}
        {historyError && <div className="history-status"><p className="error" role="alert">{historyError}</p><button type="button" className="secondary" onClick={() => { setLoading(true); setLoadVersion(version => version + 1) }}>Retry</button></div>}
        {loading && <p className="muted history-status" role="status">Loading messages…</p>}
        {!loading && !historyError && messages.length === 0 && <p className="muted history-status">Send a message to start the conversation.</p>}
        {messages.map((message, index) => {
          const mine = message.senderId === userId
          const date = new Date(message.createdAt)
          const dateLabel = day.format(date)
          const showDay = index === 0 || day.format(new Date(messages[index - 1].createdAt)) !== dateLabel

          return (
            <div className="message-group" key={message._id}>
              {showDay && <div className="message-date"><time dateTime={message.createdAt}>{dateLabel}</time></div>}
              <div className={`message ${mine ? 'message-mine' : ''}`}>
                <span className="sr-only">{mine ? 'You' : contact.fullName}</span>
                {message.image && <a href={message.image} target="_blank" rel="noreferrer"><img alt="Open image attachment" src={message.image} loading="lazy" /></a>}
                {message.text && <p>{message.text}</p>}
                <time dateTime={message.createdAt}>{clock.format(date)}</time>
              </div>
            </div>
          )
        })}
      </div>

      <form className="composer" onSubmit={send}>
        {sendError && <p className="error" role="alert">{sendError}</p>}
        {image && <div className="attachment-preview"><img src={image} alt="Attachment preview" /><button type="button" className="text-button" onClick={() => setImage('')} disabled={sending}>Remove image</button></div>}
        <div className="composer-row">
          {user.uploadsEnabled && <label className="secondary file-button">Add image<input type="file" accept={imageTypes} onChange={selectImage} disabled={sending || reading} /></label>}
          <textarea ref={composer} aria-label="Message" value={text} onChange={event => setText(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              event.currentTarget.form.requestSubmit()
            }
          }} maxLength={2000} placeholder="Write a message…" rows="1" readOnly={sending} />
          <button className="primary" disabled={sending || reading || (!text.trim() && !image)}>{sending ? 'Sending…' : 'Send'}</button>
        </div>
      </form>
    </section>
  )
}
