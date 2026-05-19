import { useState } from 'react'
import { api } from './chatApi'

export function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const signup = mode === 'signup'

  async function submit(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setBusy(true)
    try {
      onAuth(await api(`/auth/${mode}`, { method: 'POST', body: form }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-intro" aria-labelledby="brand-title">
        <span className="brand-mark" aria-hidden="true"><span /></span>
        <h1 id="brand-title">Relay</h1>
        <p>Private chats, live replies.</p>
        <div className="auth-art" aria-hidden="true"><i /><i /><i /></div>
      </section>
      <div className="auth-panel">
        <form className="auth-form" onSubmit={submit} aria-labelledby="auth-title">
          <h2 id="auth-title">{signup ? 'Create your account' : 'Sign in'}</h2>
          {signup && <label>Full name<input name="fullName" autoComplete="name" maxLength={80} required /></label>}
          <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
          <label>Password<input type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 6 : undefined} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
          <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New to Relay?'}{' '}
            <button type="button" className="text-button" disabled={busy} onClick={() => { setMode(signup ? 'login' : 'signup'); setError('') }}>
              {signup ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </div>
    </main>
  )
}
