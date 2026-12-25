// Used by scripts/lint-undef.sh: only the rules whose violations crash the app at render time.
import base from './eslint.config.mjs';

export default [
    ...base.map(({ rules: _rules, ...config }) => config),
    {
        // Not for TypeScript: no-undef can't tell a global type from a variable. tsc covers it.
        files: ['**/*.{js,jsx}'],
        // Our components share these names with browser constructors: a missing import would pass as declared.
        languageOptions: { globals: { Image: 'off', Option: 'off' } },
        rules: {
            'no-undef': 'error',
            'react/jsx-no-undef': 'error',
        },
    },
];
