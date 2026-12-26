import { useEffect, useState } from 'react'
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, Paper, Stack, TextField, Typography
} from '@mui/material'
import { listPasskeys, removePasskey } from './api/passkeys'

const formatDate = date => new Date(date).toLocaleString('tr-TR', {
  dateStyle: 'short', timeStyle: 'short'
})

export default function PasskeyRemoval({ xauth }) {
  const [keys, setKeys] = useState(null)
  const [message, setMessage] = useState(null)
  const [selected, setSelected] = useState(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    listPasskeys(xauth).then(data => {
      if (active) setKeys(data)
    }).catch(() => {
      if (active) setMessage({ type: 'error', text: 'Giriş anahtarları yüklenemedi.' })
    })
    return () => { active = false }
  }, [xauth])

  const close = () => {
    setSelected(null)
    setPassword('')
    setError('')
  }

  const confirmDelete = async event => {
    event.preventDefault()
    if (!selected || !password || deleting) return
    setDeleting(true)
    setError('')
    try {
      await removePasskey(xauth, selected._id, password)
      setKeys(keys => keys.filter(key => key._id !== selected._id))
      setMessage({ type: 'success', text: 'Giriş anahtarı silindi.' })
      close()
    } catch (err) {
      setError(err.response?.data?.errorMessage || 'Giriş anahtarı silinemedi. Lütfen tekrar deneyin.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Paper elevation={0} sx={{
      mt: 2, borderRadius: 3, border: '1px solid rgba(23,33,55,0.12)', p: { xs: 1.4, md: 2.2 }
    }}>
      <Stack spacing={1.4}>
        <Typography sx={{ fontFamily: 'Open Sans', fontWeight: 800, fontSize: 18 }}>
          Şifresiz giriş
        </Typography>
        {message && <Alert severity={message.type}>{message.text}</Alert>}
        {!keys && !message && <Typography variant="body2">Yükleniyor…</Typography>}
        {keys?.length === 0 && <Typography variant="body2">Kayıtlı giriş anahtarınız yok.</Typography>}
        {keys?.map(key => (
          <Stack key={key._id} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
            <Stack spacing={0.5}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {key.registrationPlatform || 'Kurulum platformu bilinmiyor'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Eklendi {formatDate(key.createdAt)}
                {key.lastUsedAt && (
                  <><br />Son giriş {key.lastUsedPlatform && `${key.lastUsedPlatform} · `}{formatDate(key.lastUsedAt)}</>
                )}
              </Typography>
              {key.deviceType === 'multiDevice' && (
                <Typography variant="body2">Senkronize edildiği diğer cihazlarda da kullanılabilir.</Typography>
              )}
              {key.deviceType === 'singleDevice' && (
                <Typography variant="body2">Bu anahtar tek bir cihazda saklanır.</Typography>
              )}
            </Stack>
            <Button color="error" variant="outlined" onClick={() => setSelected(key)}
              sx={{ textTransform: 'none' }}>
              Sil
            </Button>
          </Stack>
        ))}
      </Stack>
      <Dialog open={Boolean(selected)} onClose={deleting ? undefined : close}
        aria-labelledby="delete-passkey-title" maxWidth="xs" fullWidth>
        <form onSubmit={confirmDelete}>
          <DialogTitle id="delete-passkey-title">Giriş anahtarı silinsin mi?</DialogTitle>
          <DialogContent>
            <DialogContentText>
              {selected?.registrationPlatform && `${selected.registrationPlatform} üzerinden `}
              {selected && formatDate(selected.createdAt)} tarihinde eklenen anahtarla artık giriş yapamayacaksınız.
              Silmeyi onaylamak için mevcut şifrenizi girin.
            </DialogContentText>
            <TextField label="Mevcut şifreniz" type="password" autoComplete="current-password"
              fullWidth margin="normal" disabled={deleting} value={password}
              onChange={event => setPassword(event.target.value)} />
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={close} disabled={deleting} sx={{ textTransform: 'none' }}>Vazgeç</Button>
            <Button type="submit" variant="contained" color="error" disabled={!password || deleting}
              sx={{ textTransform: 'none' }}>
              {deleting ? 'Siliniyor…' : 'Sil'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Paper>
  )
}
