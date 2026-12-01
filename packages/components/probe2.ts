import { TavilySearch, type TavilySearchAPIRetrieverFields } from '@langchain/tavily'

const config: any = { apiKey: 'x' }

// Fix A: type the params as the retriever fields
const fields: TavilySearchAPIRetrieverFields = config
export const fixA = new TavilySearch(fields)

// Fix B: cast the constructor argument through the declared param type
export const fixB = new TavilySearch(config as TavilySearchAPIRetrieverFields)
