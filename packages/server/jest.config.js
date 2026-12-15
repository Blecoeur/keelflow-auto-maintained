module.exports = {
    // Use ts-jest preset for testing TypeScript files with Jest
    preset: 'ts-jest',
    // Set the test environment to Node.js
    testEnvironment: 'node',

    // Define the root directory for tests and modules
    roots: ['<rootDir>/src'],

    // Use ts-jest to transform TypeScript files
    transform: {
        '^.+\\.tsx?$': 'ts-jest',
        // sanitize-html 2.18+ depends on ESM-only htmlparser2 (and its ESM helpers);
        // transpile those packages down to CJS so Jest's CommonJS runtime can load them.
        '^.+\\.m?js$': [
            'babel-jest',
            {
                babelrc: false,
                configFile: false,
                presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
            }
        ]
    },

    // Keep skipping node_modules except the ESM-only packages pulled in by sanitize-html
    // and uuid (v14 dropped its CJS build and is ESM-only; babel-jest transpiles it down).
    transformIgnorePatterns: [
        'node_modules/(?!(.pnpm/)?(htmlparser2|entities|domhandler|domutils|domelementtype|dom-serializer|uuid)(@|/))'
    ],

    // Regular expression to find test files
    testRegex: '.*\\.test\\.tsx?$',

    // File extensions to recognize in module resolution
    moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],

    // uuid v14 is ESM-only (the CJS build was removed); redirect to the ESM entry so
    // Jest resolves it deterministically and babel-jest transpiles it (see transformIgnorePatterns).
    // typeorm is not resolvable via pnpm symlinks in the test runner; redirect to
    // the shared manual mock so all test files get the same decorator stubs without
    // needing an inline jest.mock() factory.
    moduleNameMapper: {
        '^uuid$': '<rootDir>/node_modules/uuid/dist/index.js',
        '^typeorm$': '<rootDir>/__mocks__/typeorm.ts'
    },

    // Include the package's own node_modules so that Jest can resolve
    // symlinked pnpm dependencies when tests live inside src/
    modulePaths: ['<rootDir>/node_modules'],

    // Display individual test results with the test suite hierarchy.
    verbose: true
}
