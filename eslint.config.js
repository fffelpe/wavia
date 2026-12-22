const expo = require('eslint-config-expo/flat');
const { fixupConfigRules } = require('@eslint/compat');
module.exports = [...fixupConfigRules(expo), { ignores: ['dist/**', 'site/public/**', 'supabase/functions/**', 'gateway/**', 'tests/**'] }];
