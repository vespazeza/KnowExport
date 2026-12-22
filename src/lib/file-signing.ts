export function getFileSigningSecret(): string {
  const secret = process.env.FILE_SIGNING_SECRET
  if (!secret) {
    throw new Error('FILE_SIGNING_SECRET must be set to a random value before signing or verifying file URLs')
  }
  return secret
}
