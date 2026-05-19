import { useEffect, useRef, useState } from 'react'
import { Avatar } from './Avatar'
import { api, imageTypes, readImage } from './chatApi'

export function ProfileDialog({ user, onClose, onProfile, onError }) {
  const dialog = useRef(null)
  const [image, setImage] = useState(undefined)
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function selectImage(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setReading(true)
    setError('')
    try {
      setImage(await readImage(file))
    } catch (fileError) {
      setError(fileError.message)
    } finally {
      setReading(false)
    }
  }

  async function save(event) {
    event.preventDefault()
    const fullName = new FormData(event.currentTarget).get('fullName')
    setBusy(true)
    setError('')
    try {
      onProfile(await api('/auth/profile', { method: 'PATCH', body: { fullName, image } }))
      onClose()
    } catch (requestError) {
      onError(requestError)
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} onCancel={event => { event.preventDefault(); if (!busy) onClose() }} aria-labelledby="profile-title">
      <form className="profile-form" onSubmit={save}>
        <h2 id="profile-title">Edit profile</h2>
        <div className="profile-avatar">
          <Avatar person={{ ...user, profilePic: image === undefined ? user.profilePic : image }} size="avatar-large" />
          {user.uploadsEnabled && <label className="secondary file-button">Change photo<input type="file" accept={imageTypes} onChange={selectImage} disabled={busy || reading} /></label>}
          {(image === undefined ? user.profilePic : image) && <button type="button" className="text-button" onClick={() => setImage(null)} disabled={busy || reading}>Remove photo</button>}
        </div>
        <label>Full name<input name="fullName" defaultValue={user.fullName} maxLength={80} required /></label>
        <p className="muted">{user.email}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy || reading}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </dialog>
  )
}
