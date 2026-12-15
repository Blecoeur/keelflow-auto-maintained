// Builds a database the way a given Flowise version leaves it after owner setup, so Keelflow's
// upgrade path can be tested against real upstream migrations.
// Usage: FLOWISE_PACKAGE_DIR=<unpacked flowise-<version>.tgz>/package NODE_PATH=packages/server/node_modules
//        node make-flowise-db.cjs --type sqlite <dbDir> <out.json>
//        node make-flowise-db.cjs --type postgres <out.json>   (uses DATABASE_* env, like the server)
//        node make-flowise-db.cjs <dbDir> <out.json>           (legacy form, same as --type sqlite)
// The owner is owner@flowise.test / Flowise-owner-1!; out.json receives the API key and flow name.
// Run it with a HOME other than the one Keelflow will use: Flowise's logger creates folders there.
/* eslint-disable no-console */
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const Module = require('module')

// Flowise's compiled migrations require 'flowise-components'; Keelflow ships it as 'keelflow-components'
const resolveFilename = Module._resolveFilename
Module._resolveFilename = function (request, ...rest) {
    return resolveFilename.call(this, request === 'flowise-components' ? 'keelflow-components' : request, ...rest)
}
const { DataSource } = require('typeorm')
const bcrypt = require('bcryptjs')

const args = process.argv.slice(2)
let dbType = 'sqlite'
if (args[0] === '--type') {
    dbType = args[1]
    args.splice(0, 2)
}
if (!['sqlite', 'postgres'].includes(dbType)) {
    console.error(`unknown --type "${dbType}" (want sqlite|postgres)`)
    process.exit(1)
}
const dbDir = dbType === 'sqlite' ? args[0] : undefined
const outFile = dbType === 'sqlite' ? args[1] : args[0]

if (dbType === 'sqlite') fs.mkdirSync(dbDir, { recursive: true })
const dbFile = dbType === 'sqlite' ? path.join(dbDir, 'database.sqlite') : undefined
if (dbType === 'sqlite' && fs.existsSync(dbFile)) fs.unlinkSync(dbFile)

const migrations =
    dbType === 'sqlite'
        ? require(path.join(process.env.FLOWISE_PACKAGE_DIR || './package', 'dist/database/migrations/sqlite')).sqliteMigrations
        : require(path.join(process.env.FLOWISE_PACKAGE_DIR || './package', 'dist/database/migrations/postgres')).postgresMigrations

const dataSourceOptions =
    dbType === 'sqlite'
        ? { type: 'sqlite', database: dbFile, synchronize: false, migrationsRun: false, entities: [], migrations }
        : {
              type: 'postgres',
              host: process.env.DATABASE_HOST || 'localhost',
              port: parseInt(process.env.DATABASE_PORT || '5432', 10),
              username: process.env.DATABASE_USER,
              password: process.env.DATABASE_PASSWORD,
              database: process.env.DATABASE_NAME,
              synchronize: false,
              migrationsRun: false,
              entities: [],
              migrations
          }

;(async () => {
    const ds = new DataSource(dataSourceOptions)
    await ds.initialize()
    if (dbType === 'postgres') {
        // start from an empty schema so reruns are idempotent; Flowise's migrations use uuid_generate_v4(),
        // and the extension must be (re)created after the schema reset since it lives in public
        await ds.query('DROP SCHEMA public CASCADE')
        await ds.query('CREATE SCHEMA public')
        await ds.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
    }
    await ds.runMigrations({ transaction: 'each' })
    const q = (sql, params = []) => ds.query(sql, params)

    // Only insert the columns this Flowise version actually has (schemas differ, e.g.
    // apikey.permissions only exists from Flowise 3.1.4 on).
    const columnsOf = async (table) => {
        if (dbType === 'sqlite') return (await q(`PRAGMA table_info("${table}")`)).map((c) => c.name)
        const rows = await q(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`, [
            table
        ])
        return rows.map((r) => r.column_name)
    }
    const insert = async (table, values) => {
        const cols = await columnsOf(table)
        const entries = Object.entries(values).filter(([k]) => cols.includes(k))
        const params = entries.map(([, v]) => (typeof v === 'boolean' ? (dbType === 'postgres' ? v : v ? 1 : 0) : v))
        const placeholders = entries.map((_, i) => (dbType === 'postgres' ? `$${i + 1}` : '?')).join(',')
        await q(`insert into "${table}" (${entries.map(([k]) => `"${k}"`).join(',')}) values (${placeholders})`, params)
        return cols
    }

    const roleCols = await columnsOf('role')
    const roles = roleCols.includes('organizationId')
        ? await q(`select "id", "name" from "role" where "organizationId" is null`)
        : await q(`select "id", "name" from "role"`)
    const owner = roles.find((r) => r.name === 'owner')
    if (!owner) throw new Error('owner role missing: ' + JSON.stringify(roles))

    const userId = crypto.randomUUID()
    const orgId = crypto.randomUUID()
    const wsId = crypto.randomUUID()
    const hash = bcrypt.hashSync('Flowise-owner-1!', 10)
    await insert('user', {
        id: userId,
        name: 'Flowise Owner',
        email: 'owner@flowise.test',
        credential: hash,
        status: 'active',
        createdBy: userId,
        updatedBy: userId
    })
    await insert('organization', { id: orgId, name: 'Default Organization', createdBy: userId, updatedBy: userId })
    await insert('organization_user', {
        organizationId: orgId,
        userId,
        roleId: owner.id,
        status: 'active',
        createdBy: userId,
        updatedBy: userId
    })
    await insert('workspace', { id: wsId, name: 'Default Workspace', organizationId: orgId, createdBy: userId, updatedBy: userId })
    await insert('workspace_user', { workspaceId: wsId, userId, roleId: owner.id, status: 'active', createdBy: userId, updatedBy: userId })
    const flowId = crypto.randomUUID()
    await insert('chat_flow', {
        id: flowId,
        name: 'Flow from Flowise',
        flowData: JSON.stringify({ nodes: [], edges: [] }),
        deployed: false,
        isPublic: false,
        type: 'CHATFLOW',
        workspaceId: wsId
    })
    // an API key created in Flowise, limited to viewing flows (where the version supports per-key permissions)
    const apiKey = crypto.randomBytes(32).toString('base64url')
    const salt = crypto.randomBytes(8).toString('hex')
    const buffer = crypto.scryptSync(apiKey, salt, 64)
    const apikeyCols = await insert('apikey', {
        id: crypto.randomUUID(),
        apiKey,
        apiSecret: `${buffer.toString('hex')}.${salt}`,
        keyName: 'from-flowise',
        permissions: JSON.stringify(['chatflows:view']),
        workspaceId: wsId
    })
    const executed = await q(`select count(*) as n from "migrations"`)
    const result = {
        db: dbType,
        dbFile,
        database: dbType === 'postgres' ? process.env.DATABASE_NAME : undefined,
        migrations: Number(executed[0].n),
        email: 'owner@flowise.test',
        password: 'Flowise-owner-1!',
        apiKey,
        flowName: 'Flow from Flowise',
        apiKeyHasPermissions: apikeyCols.includes('permissions')
    }
    if (outFile) fs.writeFileSync(outFile, JSON.stringify(result, null, 2))
    // Never write the API key to stdout/logs — it is only persisted to outFile for the test harness
    const { apiKey: _redactedApiKey, ...loggedResult } = result
    console.log(JSON.stringify({ ...loggedResult, apiKey: '[redacted]' }))
    await ds.destroy()
})().catch((e) => {
    console.error(e)
    process.exit(1)
})
