#!/usr/bin/env node
// Signs site/catalogue.json with the store's private key (STORE_SIGNING_KEY, a PEM ECDSA P-256 key) into
// site/catalogue.json.sig: base64 of the DER signature over the file's bytes, SHA-256. Maester Pro checks it with the
// public key built into the app. The signature is checked against store-public-key.pem before anything is published,
// so a wrong key fails here and not in everyone's app.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const key = process.env.STORE_SIGNING_KEY
if (!key) throw new Error('STORE_SIGNING_KEY is not set.')
const bytes = fs.readFileSync(path.join(ROOT, 'site', 'catalogue.json'))
const signature = crypto.sign('sha256', bytes, { key, dsaEncoding: 'der' })
const publicKey = fs.readFileSync(path.join(ROOT, 'store-public-key.pem'), 'utf8')
if (!crypto.verify('sha256', bytes, { key: publicKey, dsaEncoding: 'der' }, signature))
  throw new Error("The signing key doesn't match store-public-key.pem, so nothing was published.")
fs.writeFileSync(path.join(ROOT, 'site', 'catalogue.json.sig'), signature.toString('base64') + '\n')
console.log('Signed site/catalogue.json.')
