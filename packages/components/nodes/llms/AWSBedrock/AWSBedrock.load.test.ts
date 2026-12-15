import * as fs from 'fs'
import * as path from 'path'

// Regression test: the AWS Bedrock LLM node imports @langchain/community/llms/bedrock,
// which requires @smithy/eventstream-codec (an optional peer of @langchain/community).
// pnpm does not auto-install optional peers, and the production image (pnpm deploy --prod)
// does not hoist them, so the node failed to load with "Cannot find module
// '@smithy/eventstream-codec'". keelflow-components must therefore declare it directly.
describe('AWS Bedrock LLM node loads', () => {
    it('keelflow-components declares @smithy/eventstream-codec as a direct dependency', () => {
        const pkgPath = path.join(__dirname, '..', '..', '..', 'package.json')
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
        expect(pkg.dependencies['@smithy/eventstream-codec']).toBeDefined()
    })

    it('the node module loads and exports nodeClass', () => {
        const mod = require('./AWSBedrock')
        expect(mod.nodeClass).toBeDefined()
        expect(new mod.nodeClass().name).toBe('awsBedrock')
    })
})
