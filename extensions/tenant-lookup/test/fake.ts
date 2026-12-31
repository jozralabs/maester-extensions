import type { DnsAnswer, DnsQuestion, TenantDetails } from '@maester/api'

/** Stands in for Maester Pro: `zone` is what DNS holds, as 'name TYPE' to its values. A name that isn't there doesn't exist. */
export interface World {
  zone?: Record<string, string[]>
  /** 'name TYPE' or a name: more about its answer, such as a status, an alias or secure. */
  answers?: Record<string, Partial<DnsAnswer>>
  tenants?: Record<string, Partial<TenantDetails>>
  refuseDns?: string
  asked?: DnsQuestion[][]
  /** What a website answers, by address. One that isn't there can't be reached. */
  web?: Record<string, { status?: number; body?: string }>
  sent?: string[]
}

export function maester(world: World) {
  const zone = world.zone ?? {}
  const names = new Set(Object.keys(zone).map((key) => key.split(' ')[0]))
  world.asked = []
  world.sent = []
  const query = async (questions: DnsQuestion[]): Promise<DnsAnswer[]> => {
    world.asked!.push(questions)
    if (world.refuseDns) throw new Error(world.refuseDns)
    return questions.map(({ name, type, unchecked }) => ({
      name,
      type,
      status: names.has(name) ? 0 : 3,
      secure: false,
      records: (zone[`${name} ${type}`] ?? []).map((value) => ({ name, value })),
      alias: null,
      comment: null,
      resolver: 'Cloudflare',
      ...world.answers?.[name],
      ...world.answers?.[`${name} ${type}`],
      ...(unchecked ? world.answers?.[`${name} ${type} unchecked`] : {}),
    }))
  }
  const details = async (value: string) => ({ state: 'notFound', ...world.tenants?.[value] })
  ;(globalThis as Record<string, unknown>).maester = {
    dns: { query },
    send: async (url: string) => {
      world.sent!.push(url)
      const answer = world.web?.[url]
      if (!answer) throw new Error("The website didn't answer.")
      return { status: 200, body: '', ...answer }
    },
    lookup: {
      details,
      tenant: async (value: string) => ({ found: !!world.tenants?.[value], tenantId: world.tenants?.[value]?.tenantId }),
      cloudSync: async () => ({ on: true, throttled: false }),
      certificateSignIn: async () => ({ on: false, throttled: false }),
    },
  }
  return world
}
