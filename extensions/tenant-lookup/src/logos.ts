// Logos by the names in services.ts. To add one, put an SVG in logos/ and a line here; a service without one shows its name.
import onePassword from './logos/1password.svg'
import adobe from './logos/adobe.svg'
import akamai from './logos/akamai.svg'
import alibabacloud from './logos/alibabacloud.svg'
import anthropic from './logos/anthropic.svg'
import apple from './logos/apple.svg'
import atlassian from './logos/atlassian.svg'
import auth0 from './logos/auth0.svg'
import autodesk from './logos/autodesk.svg'
import azure from './logos/azure.svg'
import box from './logos/box.svg'
import canva from './logos/canva.svg'
import cisco from './logos/cisco.svg'
import citrix from './logos/citrix.svg'
import cloudflare from './logos/cloudflare.svg'
import cursor from './logos/cursor.svg'
import digitalocean from './logos/digitalocean.svg'
import docker from './logos/docker.svg'
import dropbox from './logos/dropbox.svg'
import figma from './logos/figma.svg'
import fortinet from './logos/fortinet.svg'
import gandi from './logos/gandi.svg'
import godaddy from './logos/godaddy.svg'
import google from './logos/google.svg'
import googleCloud from './logos/google-cloud.svg'
import hetzner from './logos/hetzner.svg'
import hubspot from './logos/hubspot.svg'
import icloud from './logos/icloud.svg'
import ionos from './logos/ionos.svg'
import keycloak from './logos/keycloak.svg'
import lastpass from './logos/lastpass.svg'
import mailgun from './logos/mailgun.svg'
import meta from './logos/meta.svg'
import miro from './logos/miro.svg'
import mongodb from './logos/mongodb.svg'
import namecheap from './logos/namecheap.svg'
import notion from './logos/notion.svg'
import okta from './logos/okta.svg'
import onelogin from './logos/onelogin.svg'
import openai from './logos/openai.svg'
import oracle from './logos/oracle.svg'
import ovh from './logos/ovh.svg'
import pingIdentity from './logos/ping-identity.svg'
import postman from './logos/postman.svg'
import protonmail from './logos/protonmail.svg'
import rackspace from './logos/rackspace.svg'
import route53 from './logos/route53.svg'
import rsa from './logos/rsa.svg'
import salesforce from './logos/salesforce.svg'
import shopify from './logos/shopify.svg'
import slack from './logos/slack.svg'
import squarespace from './logos/squarespace.svg'
import statuspage from './logos/statuspage.svg'
import stripe from './logos/stripe.svg'
import teamviewer from './logos/teamviewer.svg'
import trendmicro from './logos/trendmicro.svg'
import vercel from './logos/vercel.svg'
import webex from './logos/webex.svg'
import windows from './logos/windows.svg'
import wix from './logos/wix.svg'
import zoho from './logos/zoho.svg'
import zoom from './logos/zoom.svg'

const LOGOS: Record<string, string> = {
  '1Password': onePassword,
  'AD FS': windows,
  Adobe: adobe,
  Akamai: akamai,
  'Alibaba Cloud DNS': alibabacloud,
  'Amazon Route 53': route53,
  Anthropic: anthropic,
  Apple: apple,
  Atlassian: atlassian,
  Auth0: auth0,
  Autodesk: autodesk,
  'Azure DNS': azure,
  Box: box,
  Canva: canva,
  Cisco: cisco,
  'Cisco Duo': cisco,
  'Cisco Intersight': cisco,
  'Cisco Secure Email': cisco,
  Citrix: citrix,
  Cloudflare: cloudflare,
  'Cloudflare Access': cloudflare,
  'Cloudflare Email Routing': cloudflare,
  'Cloudflare Email Security': cloudflare,
  Cursor: cursor,
  DigitalOcean: digitalocean,
  Docker: docker,
  Dropbox: dropbox,
  Figma: figma,
  'FortiMail Cloud': fortinet,
  Gandi: gandi,
  GoDaddy: godaddy,
  Google: google,
  'Google Cloud DNS': googleCloud,
  'Google Workspace': google,
  Hetzner: hetzner,
  HubSpot: hubspot,
  'iCloud Mail': icloud,
  IONOS: ionos,
  Keycloak: keycloak,
  LastPass: lastpass,
  Mailgun: mailgun,
  Meta: meta,
  Miro: miro,
  MongoDB: mongodb,
  Namecheap: namecheap,
  Notion: notion,
  Okta: okta,
  OneLogin: onelogin,
  OpenAI: openai,
  'Oracle Dyn': oracle,
  'Oracle Identity': oracle,
  OVHcloud: ovh,
  'Ping Identity': pingIdentity,
  PingFederate: pingIdentity,
  PingOne: pingIdentity,
  Postman: postman,
  'Proton Mail': protonmail,
  Rackspace: rackspace,
  'RSA SecurID': rsa,
  Salesforce: salesforce,
  Shopify: shopify,
  Slack: slack,
  Squarespace: squarespace,
  Statuspage: statuspage,
  Stripe: stripe,
  TeamViewer: teamviewer,
  'Trend Micro Email Security': trendmicro,
  Vercel: vercel,
  Webex: webex,
  Wix: wix,
  'Zoho Mail': zoho,
  Zoom: zoom,
}

/** These spell the name themselves, so it isn't written beside them. */
const WORDMARKS = new Set([onelogin, pingIdentity, rsa])

export const logoOf = (name: string | null | undefined): string | null => (name && Object.hasOwn(LOGOS, name) ? LOGOS[name]! : null)
export const spellsItsName = (logo: string) => WORDMARKS.has(logo)
