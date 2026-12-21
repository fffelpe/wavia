const expo = require('eslint-config-expo/flat');
module.exports = [...expo, { ignores: ['dist/**', 'supabase/functions/**', 'gateway/**', 'tests/**'] }];
