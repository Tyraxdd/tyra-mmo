// For a friend who forgot their password. Stop the server first, then:
//   node reset.js <data folder> <their email> <new password>
'use strict';

const { openAccounts } = require('./accounts');
const [dataDir, email, password] = process.argv.slice(2);
if (!dataDir || !email || !password) { console.log('Usage: node reset.js <data folder> <email> <new password>'); process.exit(1); }
const accounts = openAccounts(dataDir), problem = accounts.passwordProblem(password);
console.log(problem || (accounts.reset(email, password) ? 'Password changed.' : 'No account has that email.'));
