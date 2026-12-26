const express = require('express')
const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server')
const { authenticate } = require('../middleware/authenticate')
const { User } = require('../models/user')

const router = express.Router()
const origin = new URL(process.env.PASSKEY_ORIGIN || 'https://idaloca.com')
const rpID = origin.hostname
const timeout = 120000

const Passkey = mongoose.model('Passkey', new mongoose.Schema({
  _id: String,
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  publicKey: { type: Buffer, required: true },
  counter: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
  lastUsedAt: Date
}))

const Challenge = mongoose.model('PasskeyChallenge', new mongoose.Schema({
  _id: String,
  challenge: String,
  purpose: String,
  userId: mongoose.Schema.Types.ObjectId,
  expiresAt: { type: Date, expires: 0 }
}))

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

function checkPassword(req, res, next) {
  if (!req.user.matchesPassword(req.body?.currentPassword)) {
    return res.status(403).send({ errorMessage: 'Mevcut şifre hatalı.' })
  }
  next()
}

async function sendOptions(res, options, purpose, userId) {
  const requestId = randomUUID()
  await Challenge.create({
    _id: requestId, challenge: options.challenge, purpose, userId,
    expiresAt: new Date(Date.now() + timeout)
  })
  res.send({ requestId, options })
}

async function consumeChallenge(req, purpose) {
  const requestId = req.body?.requestId
  if (typeof requestId !== 'string') return null
  return Challenge.findOneAndDelete({
    _id: requestId, purpose, userId: req.user?._id || null,
    expiresAt: { $gt: new Date() }
  })
}

function userHandle(id) {
  return Buffer.from(id.toString(), 'hex')
}

function verificationOptions(challenge, response) {
  return {
    response,
    expectedChallenge: challenge.challenge,
    expectedOrigin: origin.origin,
    expectedRPID: rpID,
    requireUserVerification: true
  }
}

router.get('/', authenticate, async (req, res) => {
  const keys = await Passkey.find({ userId: req.user._id })
    .select('createdAt lastUsedAt').sort({ createdAt: -1 }).lean()
  res.send(keys)
})

router.post('/register/options', authenticate, checkPassword, async (req, res) => {
  const keys = await Passkey.find({ userId: req.user._id }).select('_id').lean()
  const options = await generateRegistrationOptions({
    rpName: 'İDA', rpID, timeout,
    userID: userHandle(req.user._id),
    userName: req.user.ePosta || req.user.matrikul,
    userDisplayName: req.user.adSoyad || req.user.ePosta,
    attestationType: 'none',
    excludeCredentials: keys.map(key => ({ id: key._id })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
  })
  await sendOptions(res, options, 'register', req.user._id)
})

router.post('/register/verify', authenticate, async (req, res) => {
  const challenge = await consumeChallenge(req, 'register')
  if (!challenge) return res.sendStatus(400)
  const result = await verifyRegistrationResponse(
    verificationOptions(challenge, req.body.response)
  ).catch(() => null)
  if (!result?.verified) return res.sendStatus(400)
  const { id, publicKey, counter } = result.registrationInfo.credential
  try {
    const key = await Passkey.create({
      _id: id, userId: req.user._id, publicKey: Buffer.from(publicKey), counter
    })
    res.status(201).send({ _id: key._id, createdAt: key.createdAt })
  } catch (error) {
    if (error.code !== 11000) throw error
    res.status(409).send({ errorMessage: 'Bu passkey zaten kayıtlı.' })
  }
})

router.delete('/:id', authenticate, checkPassword, async (req, res) => {
  const result = await Passkey.deleteOne({ _id: req.params.id, userId: req.user._id })
  res.sendStatus(result.deletedCount ? 204 : 404)
})

router.post('/login/options', async (req, res) => {
  const options = await generateAuthenticationOptions({ rpID, timeout, userVerification: 'required' })
  await sendOptions(res, options, 'login')
})

router.post('/login/verify', async (req, res) => {
  const challenge = await consumeChallenge(req, 'login')
  const { response } = req.body || {}
  if (!challenge || typeof response?.id !== 'string') return res.sendStatus(400)
  const key = await Passkey.findById(response.id)
  if (!key || response.response?.userHandle !== userHandle(key.userId).toString('base64url')) {
    return res.sendStatus(400)
  }
  const result = await verifyAuthenticationResponse({
    ...verificationOptions(challenge, response),
    credential: { id: key._id, publicKey: key.publicKey, counter: key.counter }
  }).catch(() => null)
  if (!result?.verified) return res.sendStatus(400)
  const user = await User.findById(key.userId)
  if (!user) return res.sendStatus(400)
  const updated = await Passkey.updateOne({ _id: key._id, counter: key.counter }, {
    counter: result.authenticationInfo.newCounter, lastUsedAt: new Date()
  })
  if (!updated.matchedCount) return res.sendStatus(400)
  const xauth = await user.generateAuthToken()
  res.header('xauth', xauth).send(user)
})

module.exports = router
