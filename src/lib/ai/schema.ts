import { z } from 'zod'

export const AnalysisResponseSchema = z.object({
  short_text: z.string(),
  points: z.array(
    z.object({
      heading: z.string(),
      text: z.string(),
      clause_ref: z.string(),
      source_quote: z.string(),
    })
  ),
  not_found: z.array(z.string()),
  full_text: z.string(),
  // optional, not just nullable: tolerates an older/odd model response that
  // omits the field entirely rather than failing the whole analysis over it
  suggested_topic: z.string().nullable().optional(),
})

export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim()
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return match ? match[1] : trimmed
}

export function parseAnalysisResponse(raw: string): AnalysisResponse {
  try {
    const stripped = stripCodeFence(raw)
    const parsed = JSON.parse(stripped)
    return AnalysisResponseSchema.parse(parsed)
  } catch {
    throw new Error('ไม่สามารถอ่านผลวิเคราะห์ได้')
  }
}
