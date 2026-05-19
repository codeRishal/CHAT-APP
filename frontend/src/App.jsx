import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthForm } from './AuthForm'
import { Avatar } from './Avatar'
import { Conversation } from './Conversation'
import { ProfileDialog } from './ProfileDialog'
import { api, socket } from './chatApi'
import './App.css'

function newer(current, incoming) {
  return !current || (incoming && incoming._id >= current._id) ? incoming : current
}

function Chat({ user, onProfile, onLogout }) {
  const userId = user._id
  const [contacts, setContacts] = useState([])
  const [contactsLoading, setContactsLoading] = useState(true)
  const [contactsError, setContactsError] = useState('')
  const [reload, setReload] = useState(0)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [online, setOnline] = useState([])
  const [unread, setUnread] = useState({})
  const [connection, setConnection] = useState('Connecting…')
  const [showProfile, setShowProfile] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const selected = useRef(null)

  const handleError = useCallback(error => {
    if (error.status === 401) onLogout()
  }, [onLogout])

  const updateLatest = useCallback(message => {
    const contactId = message.senderId === userId ? message.recipientId : message.senderId
    setContacts(current => current.map(contact => contact._id === contactId ? { ...contact, latest: newer(contact.latest, message) } : contact))
  }, [userId])

  useEffect(() => {
    const controller = new AbortController()
    let requestNumber = 0

    async function refresh() {
      const request = ++requestNumber
      try {
        const result = await api('/messages/contacts', { signal: controller.signal })
        if (request !== requestNumber || controller.signal.aborted) return
        setContacts(current => {
          const latestById = new Map(current.map(contact => [contact._id, contact.latest]))
          return result.map(contact => ({ ...contact, latest: newer(latestById.get(contact._id), contact.latest) }))
        })
        setContactsError('')
      } catch (error) {
        if (controller.signal.aborted || request !== requestNumber) return
        handleError(error)
        setContactsError(error.message)
      } finally {
        if (!controller.signal.aborted && request === requestNumber) setContactsLoading(false)
      }
    }

    function connected() {
      setConnection('Live')
    }

    function disconnected() {
      setConnection('Offline')
      setOnline([])
    }

    function presence(ids) {
      setOnline(ids)
      refresh()
    }

    function receive(message) {
      updateLatest(message)
      if (message.recipientId === userId && message.senderId !== selected.current) {
        setUnread(current => ({ ...current, [message.senderId]: (current[message.senderId] || 0) + 1 }))
      }
    }

    function profileUpdate(profile) {
      setContacts(current => current.map(contact => contact._id === profile._id ? { ...contact, ...profile } : contact))
    }

    socket.on('connect', connected)
    socket.on('disconnect', disconnected)
    socket.on('connect_error', disconnected)
    socket.on('presence', presence)
    socket.on('message', receive)
    socket.on('profile', profileUpdate)
    socket.connect()
    refresh()

    return () => {
      controller.abort()
      socket.off('connect', connected)
      socket.off('disconnect', disconnected)
      socket.off('connect_error', disconnected)
      socket.off('presence', presence)
      socket.off('message', receive)
      socket.off('profile', profileUpdate)
      socket.disconnect()
    }
  }, [handleError, updateLatest, userId, reload])

  function selectContact(id) {
    selected.current = id
    setSelectedId(id)
    if (id) setUnread(current => ({ ...current, [id]: 0 }))
  }

  async function logout() {
    setLoggingOut(true)
    setLogoutError('')
    try {
      await api('/auth/logout', { method: 'POST' })
      onLogout()
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setLoggingOut(false)
    }
  }

  const activeContact = contacts.find(contact => contact._id === selectedId)
  const visibleContacts = contacts.filter(contact => contact.fullName.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((first, second) => (second.latest?._id || '').localeCompare(first.latest?._id || '') || first.fullName.localeCompare(second.fullName))

  return (
    <main className={`chat-shell ${activeContact ? 'has-conversation' : ''}`}>
      <aside className="sidebar" aria-labelledby="contacts-title">
        <div className="chat-brand">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>Relay</span>
          <span className={`connection ${connection === 'Live' ? 'is-live' : ''}`} role="status">{connection}</span>
        </div>
        <div className="contacts-heading">
          <h1 id="contacts-title">Chats</h1>
          <label className="search"><span className="sr-only">Search contacts</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search contacts" /></label>
        </div>
        <div className="contacts">
          {contactsError && <div className="contact-status"><p className="error" role="alert">{contactsError}</p><button type="button" className="secondary" onClick={() => setReload(version => version + 1)}>Retry</button></div>}
          {contactsLoading && <p className="contact-status muted" role="status">Loading contacts…</p>}
          {!contactsLoading && !contactsError && !visibleContacts.length && <div className="contact-status"><p className="muted">{contacts.length ? 'No matching contacts.' : 'No other accounts have joined yet.'}</p>{contacts.length === 0 && <button type="button" className="secondary" onClick={() => setReload(version => version + 1)}>Refresh</button>}</div>}
          <ul>
            {visibleContacts.map(contact => (
              <li key={contact._id}>
                <button type="button" className="contact" aria-current={selectedId === contact._id ? 'true' : undefined} onClick={() => selectContact(contact._id)}>
                  <Avatar person={contact} online={online.includes(contact._id)} />
                  <span className="contact-text"><strong>{contact.fullName}</strong><span>{contact.latest?.text || (contact.latest?.image ? 'Image' : online.includes(contact._id) ? 'Online' : 'Start a chat')}</span></span>
                  {unread[contact._id] > 0 && <span className="unread" aria-label={`${unread[contact._id]} unread messages`}>{unread[contact._id]}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="sidebar-footer">
          <button type="button" className="profile-button" onClick={() => setShowProfile(true)} aria-label={`Edit profile for ${user.fullName}`}><Avatar person={user} /><span>{user.fullName}</span></button>
          <button type="button" className="text-button" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Signing out…' : 'Sign out'}</button>
          {logoutError && <p className="error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      {activeContact ? <Conversation key={activeContact._id} contact={activeContact} user={user} online={online.includes(activeContact._id)} onBack={() => selectContact(null)} onError={handleError} onLatest={updateLatest} /> : (
        <section className="empty-conversation"><span className="brand-mark" aria-hidden="true"><span /></span><h2>Open a conversation</h2><p className="muted">Select a contact to start chatting.</p></section>
      )}

      {showProfile && <ProfileDialog user={user} onClose={() => setShowProfile(false)} onProfile={onProfile} onError={handleError} />}
    </main>
  )
}

export default function App() {
  const [session, setSession] = useState({ loading: true, user: null, error: '' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    api('/auth/check', { signal: controller.signal })
      .then(user => setSession({ loading: false, user, error: '' }))
      .catch(error => {
        if (!controller.signal.aborted) setSession({ loading: false, user: null, error: error.status === 401 ? '' : error.message })
      })

    return () => controller.abort()
  }, [attempt])

  const setUser = useCallback(user => setSession({ loading: false, user, error: '' }), [])
  const logout = useCallback(() => setUser(null), [setUser])

  if (session.loading || session.error) {
    return <main className="startup">{session.loading ? <p role="status">Connecting to Relay…</p> : <><p className="error" role="alert">{session.error}</p><button type="button" className="primary" onClick={() => { setSession(current => ({ ...current, loading: true })); setAttempt(version => version + 1) }}>Retry</button></>}</main>
  }

  return session.user ? <Chat key={session.user._id} user={session.user} onProfile={setUser} onLogout={logout} /> : <AuthForm onAuth={setUser} />
}
