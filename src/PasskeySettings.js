import { useEffect, useState } from 'react'
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material'
import { browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { listPasskeys, registerPasskey, removePasskey } from './api/passkeys'

const formatDate = date => new Date(date).toLocaleString('tr-TR', {
  dateStyle: 'short', timeStyle: 'short'
})

export default function PasskeySettings({ xauth }) {
  const [keys, setKeys] = useState([])
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState(null)
  const supported = browserSupportsWebAuthn()

  useEffect(() => {
    let active = true
    listPasskeys(xauth).then(keys => {
      if (active) setKeys(keys)
    }).catch(() => {
      if (active) setMessage({ type: 'error', text: 'Passkey listesi alınamadı.' })
    }).finally(() => {
      if (active) setBusy(false)
    })
    return () => { active = false }
  }, [xauth])

  const update = async (id) => {
    setBusy(true)
    setMessage(null)
    try {
      if (id) {
        await removePasskey(xauth, id, password)
        setKeys(keys => keys.filter(key => key._id !== id))
      } else {
        const key = await registerPasskey(xauth, password)
        setKeys(keys => [key, ...keys])
      }
      setPassword('')
      setMessage({ type: 'success', text: id ? 'Passkey kaldırıldı.' : 'Passkey eklendi.' })
    } catch (error) {
      const text = error.response?.data?.errorMessage || (error.name === 'NotAllowedError'
        ? 'İşlem iptal edildi veya süre doldu.'
        : 'Passkey işlemi tamamlanamadı. Tekrar deneyin.')
      setMessage({ type: 'error', text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Paper elevation={0} sx={{ mb: 2, borderRadius: 3, border: '1px solid rgba(23,33,55,0.12)', p: { xs: 1.4, md: 2.2 } }}>
      <Stack spacing={1.4}>
        <Typography sx={{ fontWeight: 800, fontSize: 18 }}>Passkey</Typography>
        <Typography variant="body2">
          {supported ? 'Cihazınızın ekran kilidiyle giriş yapmak için passkey ekleyin.' : 'Bu tarayıcı passkey eklemeyi desteklemiyor.'}
        </Typography>
        {message && <Alert severity={message.type}>{message.text}</Alert>}
        {(supported || keys.length > 0) && (
          <TextField
            label="Passkey işlemleri için mevcut şifre"
            type="password"
            autoComplete="current-password"
            disabled={busy}
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
        )}
        {supported && (
          <Button variant="outlined" disabled={busy || !password} onClick={() => update()}
            sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>
            Passkey ekle
          </Button>
        )}
        {keys.map(key => (
          <Stack key={key._id} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
            <Typography variant="body2">
              Eklenme {formatDate(key.createdAt)}
              {key.lastUsedAt && <><br />Son giriş {formatDate(key.lastUsedAt)}</>}
            </Typography>
            <Button color="error" disabled={busy || !password} onClick={() => update(key._id)}>
              Kaldır
            </Button>
          </Stack>
        ))}
      </Stack>
    </Paper>
  )
}
