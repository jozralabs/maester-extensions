import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse, parseAll } from '../src/input.ts'

const ID = '3b7e4170-8348-4aa4-bfae-06a3e1867469'

test('takes a domain however it is written', () => {
  for (const text of ['contoso.com', ' Contoso.COM. ', 'https://www.contoso.com/about?x=1', 'www.contoso.com', '@contoso.com', 'contoso.com/path'])
    assert.equal(parse(text)?.value, 'contoso.com', text)
  assert.equal(parse('mail.contoso.co.uk')?.value, 'mail.contoso.co.uk')
  assert.equal(parse('münchen.de')?.value, 'xn--mnchen-3ya.de')
})

test('a sign-in name keeps the whole name and looks up its domain', () => {
  assert.deepEqual(parse('Ada@Contoso.com'), { text: 'Ada@Contoso.com', kind: 'signInName', value: 'contoso.com', signInName: 'Ada@contoso.com' })
})

test('finds the ID in an address or the tenant in a SharePoint one', () => {
  assert.equal(parse(ID.toUpperCase())?.value, ID)
  assert.equal(parse(`https://login.microsoftonline.com/${ID}/oauth2`)?.kind, 'id')
  assert.equal(parse('https://contoso-my.sharepoint.com/personal/ada')?.value, 'contoso.onmicrosoft.com')
  assert.equal(parse('contoso.sharepoint.us')?.value, 'contoso.onmicrosoft.us')
})

test('refuses what is none of these', () => {
  for (const text of ['', 'contoso', '10.0.0.1', 'a b', 'user@', 'contoso.c', '-x-.com', 'http://[::1]/']) assert.equal(parse(text), null, text)
})

test('a pasted list gives each value once and says what it could not read', () => {
  const { asked, unknown } = parseAll('contoso.com, fabrikam.com;contoso.com\nnope\n<ada@contoso.com>')
  assert.deepEqual(asked.map(({ value, kind }) => `${kind} ${value}`), ['domain contoso.com', 'domain fabrikam.com', 'signInName contoso.com'])
  assert.deepEqual(unknown, ['nope'])
})
