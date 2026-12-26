import axios from 'axios'
import { sendSignal, startAuthentication, startRegistration } from '@simplewebauthn/browser'

const base = '/api/passkeys'

// WebAuthn cannot enumerate a browser's saved passkeys. Remember only successful use.
function rememberPasskey(credentialId) {
  try {
    localStorage.setItem('passkey:' + credentialId, '1')
  } catch {
    // Private browsing can restrict local storage.
  }
}

function forgetPasskey(credentialID, rpID) {
  try {
    localStorage.removeItem('passkey:' + credentialID)
  } catch {
    // Storage restrictions must not prevent the browser notification.
  }
  if (typeof window.PublicKeyCredential?.signalUnknownCredential === 'function') {
    sendSignal({ signalName: 'unknownCredential', rpID, credentialID }).catch(() => {})
  }
}

export async function shouldOfferPasskey(xauth) {
  const keys = await listPasskeys(xauth)
  if (!Array.isArray(keys)) return false
  if (keys.length === 0) return true

  try {
    return !keys.some(key => localStorage.getItem('passkey:' + key._id) === '1')
  } catch {
    return true
  }
}

export async function signInWithPasskey() {
  const { data: { options, requestId } } = await axios.post(base + '/login/options')
  const response = await startAuthentication({ optionsJSON: options })
  try {
    const session = await axios.post(base + '/login/verify', { requestId, response })
    rememberPasskey(response.id)
    return session
  } catch (error) {
    if (error.response?.data?.code === 'UNKNOWN_PASSKEY') {
      forgetPasskey(response.id, options.rpId)
    }
    throw error
  }
}

export async function registerPasskey(xauth, currentPassword) {
  const config = { headers: { xauth } }
  const { data: { options, requestId } } = await axios.post(
    base + '/register/options', { currentPassword }, config
  )
  const response = await startRegistration({ optionsJSON: options })
  const { data } = await axios.post(base + '/register/verify', { requestId, response }, config)
  rememberPasskey(data._id)
  return data
}

export async function listPasskeys(xauth) {
  const { data } = await axios.get(base, { headers: { xauth }, timeout: 5000 })
  return data
}

export async function removePasskey(xauth, id, currentPassword) {
  const response = await axios.delete(base + '/' + encodeURIComponent(id), {
    headers: { xauth },
    data: { currentPassword },
    timeout: 10000
  })
  forgetPasskey(id, response.headers['x-passkey-rp-id'] || window.location.hostname)
}
