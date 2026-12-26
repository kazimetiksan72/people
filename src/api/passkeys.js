import axios from 'axios'
import { startAuthentication, startRegistration } from '@simplewebauthn/browser'

const base = '/api/passkeys'

export async function signInWithPasskey() {
  const { data: { options, requestId } } = await axios.post(base + '/login/options')
  const response = await startAuthentication({ optionsJSON: options })
  return axios.post(base + '/login/verify', { requestId, response })
}

export async function registerPasskey(xauth, currentPassword) {
  const config = { headers: { xauth } }
  const { data: { options, requestId } } = await axios.post(
    base + '/register/options', { currentPassword }, config
  )
  const response = await startRegistration({ optionsJSON: options })
  const { data } = await axios.post(base + '/register/verify', { requestId, response }, config)
  return data
}

export async function listPasskeys(xauth) {
  const { data } = await axios.get(base, { headers: { xauth }, timeout: 5000 })
  return data
}

export function removePasskey(xauth, id, currentPassword) {
  return axios.delete(base + '/' + id, { headers: { xauth }, data: { currentPassword } })
}
