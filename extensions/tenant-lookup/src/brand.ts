import { send } from '@maester/api'

// The logo a domain gives to mail apps (BIMI). It is on the organization's website or its certificate company's, so it is read only
// after the person selects the button.

/** BIMI asks for 32 KB. Some are larger, and mail apps differ in what they take. */
const MOST = 512 * 1024

/** The logo as a data: address for an <img>, where an SVG can't run a script or load anything. */
export async function readLogo(address: string): Promise<string> {
  const { status, body } = await send(address, { method: 'GET' })
  if (status !== 200 || body.length > MOST || !/<svg[\s>]/i.test(body)) throw new Error("There is no logo at the address in the domain's record.")
  return `data:image/svg+xml,${encodeURIComponent(body)}`
}
