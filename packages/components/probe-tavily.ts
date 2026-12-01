import { TavilySearch } from '@langchain/tavily'

// Probe 1: same shape as the failing call site (config typed as any)
const config: any = { apiKey: 'x', topic: 'general', searchDepth: 'basic' }
export const probe1 = new TavilySearch(config)

// Probe 2: explicitly typed params
import type { ToolParams } from '@langchain/core/tools'
const params: ToolParams & { tavilyApiKey?: string } = { tavilyApiKey: 'x' }
export const probe2 = new TavilySearch(params)

// Probe 3: empty object
export const probe3 = new TavilySearch({})
