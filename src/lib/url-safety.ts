import { isIP } from 'node:net'
import { promises as dns } from 'node:dns'

export class UnsafeUrlError extends Error {}

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number)
  if (a === 0) return true // "this network" 0.0.0.0/8, includes 0.0.0.0 itself
  if (a === 127) return true // loopback 127.0.0.0/8
  if (a === 10) return true // private 10.0.0.0/8
  if (a === 172 && b >= 16 && b <= 31) return true // private 172.16.0.0/12
  if (a === 192 && b === 168) return true // private 192.168.0.0/16
  if (a === 169 && b === 254) return true // link-local 169.254.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT 100.64.0.0/10
  return false
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase()
  if (normalized === '::1') return true // loopback
  if (normalized === '::') return true // unspecified address
  if (/^fe[89ab][0-9a-f]:/.test(normalized)) return true // link-local fe80::/10
  if (/^f[cd][0-9a-f]{2}:/.test(normalized)) return true // unique-local fc00::/7

  const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPrivateIPv4(mapped[1])

  return false
}

function isPrivateAddress(ip: string): boolean {
  return isIP(ip) === 6 ? isPrivateIPv6(ip) : isPrivateIPv4(ip)
}

export async function assertPublicHost(hostname: string): Promise<void> {
  if (hostname.toLowerCase() === 'localhost') {
    throw new UnsafeUrlError('localhost is not allowed')
  }

  if (isIP(hostname)) {
    if (isPrivateAddress(hostname)) {
      throw new UnsafeUrlError(`${hostname} is an internal address`)
    }
    return
  }

  const addresses = await dns.lookup(hostname, { all: true })
  for (const { address } of addresses) {
    if (isPrivateAddress(address)) {
      throw new UnsafeUrlError(`${hostname} resolves to an internal address (${address})`)
    }
  }
}
