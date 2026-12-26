import { Avatar, Box, Link } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { useRedux } from './redux/hooks'

export default function MenuProfile() {
  const { profile, users } = useRedux()
  const member = users.find(user => user._id === profile?._id) || profile
  if (!member) return null

  const photo = member.photoUrl || (member.matrikul
    ? `/images/${encodeURIComponent(member.matrikul)}.${member.photoExt || 'jpg'}`
    : undefined)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, py: 2 }}>
      <Avatar
        src={photo}
        alt={member.adSoyad || 'Profil fotoğrafı'}
        sx={{ width: 84, height: 84, bgcolor: '#17233c', fontSize: 30 }}
      >
        {member.adSoyad?.trim().charAt(0)}
      </Avatar>
      <Link component={RouterLink} to="/profilim" underline="hover"
        sx={{ color: '#17233c', fontFamily: 'Open Sans', fontWeight: 800, py: 0.5 }}>
        Profilim
      </Link>
    </Box>
  )
}
