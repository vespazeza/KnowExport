export type AIAnalysisInput = { kind: 'text'; text: string } | { kind: 'pdf'; buffer: Buffer }

export interface AIClient {
  analyze(input: AIAnalysisInput, prompt: string): Promise<string>
}
