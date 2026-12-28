import React, { useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './login.css'
import { useBoxEnhance, AuthStage, busy } from './shared.jsx'
import { auth } from '../../lib/auth.js'

function destination(session, target) {
  const staff = session.principals?.length > 0
  const client = session.clientPrincipals?.length > 0
  if (!staff && !client) return '/onboarding'
  if (target) {
    try {
      const url = new URL(target, location.origin)
      if (url.origin === location.origin && ((staff && /^\/(workspace|project)\//.test(url.pathname)) ||
          (client && url.pathname.startsWith('/portal/')))) return url.pathname + url.search + url.hash
    } catch { /* Use the user's home. */ }
  }
  return staff ? '/workspace/dashboard' : '/portal/portal-projects'
}

function LoginApp() {
  const boxRef = useRef(null)
  const errRef = useRef(null)
  const btnRef = useRef(null)
  const [errorMessage, setErrorMessage] = useState('Email or password is incorrect.')
  const [showError, setShowError] = useState(false)
  const [noticeMessage, setNoticeMessage] = useState('')

  useBoxEnhance(boxRef)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('notice') === 'org_created') {
      setNoticeMessage('Your organization is ready. Sign in again to continue.')
      try {
        const stored = sessionStorage.getItem('__dw_prefill_email')
        if (stored) {
          const emailInput = document.getElementById('e')
          if (emailInput) emailInput.value = stored
          sessionStorage.removeItem('__dw_prefill_email')
        }
      } catch (_) {}
    } else if (params.get('notice') === 'session_ended' || params.get('reason') === 'session_updated' || params.get('reason') === 'expired') {
      setNoticeMessage('Your session ended. Please sign in again.')
    }

    // If already authenticated, redirect to workspace or onboarding
    let active = true
    auth.init().then((session) => {
      if (!active || !session.authenticated) return
      const returnTo = params.get('returnTo')
      window.location.replace(destination(session, returnTo))
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setShowError(false)

    const form = e.currentTarget
    const email = form.querySelector('#e').value.trim()
    const password = form.querySelector('#p').value
    const btn = btnRef.current
    const origText = btn.textContent
    btn.disabled = true
    btn.textContent = 'Signing in…'

    try {
      const session = await auth.login(email, password)
      window.location.replace(destination(session, new URLSearchParams(location.search).get('returnTo')))
    } catch (err) {
      btn.disabled = false
      btn.textContent = origText
      setErrorMessage(err.details?.message || err.message || 'Email or password is incorrect.')
      setShowError(true)
    }
  }

  return (
    <main className="split">
      <AuthStage ariaHiddenFalse msg={<><h2>Pick up where the <mark className="hm">timeline</mark> left off.</h2><p>Your projects, reviews and clients are exactly as you left them.</p></>} />
      <section className="formside"><div className="box" ref={boxRef}>
        <h1>Sign in</h1><p>Use the email you registered with.</p>
        {noticeMessage && (
          <div className="msg" role="status" style={{ marginBottom: 16 }}>
            {noticeMessage}
          </div>
        )}
        <div className="msg err" role="alert" hidden={!showError} id="err" ref={errRef}>
          {errorMessage}
        </div>
        <form onSubmit={handleSubmit}>
          <div className="fld"><label htmlFor="e">Email</label><input id="e" type="email" autoComplete="email" required /></div>
          <div className="fld"><label htmlFor="p">Password</label><input id="p" type="password" autoComplete="current-password" required /></div>
          <div className="row"><span /><a href="/forgot-password">Forgot your password?</a></div>
          <button className="btn lime" type="submit" ref={btnRef}>Sign in</button>
        </form>
        <p className="alt">New here? <a href="/register">Create an account</a></p>
      </div></section>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<LoginApp />)
