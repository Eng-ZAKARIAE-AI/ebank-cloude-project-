import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const origin = (process.env.EBANK_URL || 'http://localhost').replace(/\/$/, '');
const password = process.env.DEMO_PASSWORD || 'EBank-Demo-2026';

function request(path, { token, body, key } = {}) {
  const headers = new Headers();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (key) headers.set('Idempotency-Key', key);
  if (body) headers.set('Content-Type', 'application/json');
  return fetch(origin + path, {
    method: body ? 'POST' : 'GET',
    headers, body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}

async function ready(path, check) {
  const deadline = Date.now() + 180_000;
  while (true) {
    try {
      const response = await request(path);
      assert.equal(response.status, 200);
      await check(response);
      return;
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await delay(2500);
    }
  }
}

await ready('/', async response => assert.match(await response.text(), /<title>EBank/));
await ready('/register', async response => assert.match(await response.text(), /<title>EBank/));
for (const path of ['/api/auth/health', '/api/banking/health']) {
  await ready(path, async response => assert.equal((await response.json()).status, 'UP'));
}
assert.equal((await request('/api/accounts')).status, 401);
console.log('Frontend, readiness des deux services et protection de l’API vérifiés.');
if (process.argv.includes('--health-only')) process.exit(0);

async function login(username, suppliedPassword = password) {
  return request('/api/auth/login', { body: { username, password: suppliedPassword } });
}

const registrationId = randomUUID();
const registrationPassword = 'Cv7!' + randomUUID();
const registration = {
  username: 'client-' + registrationId,
  full_name: 'Compte de test',
  email: registrationId + '@example.test',
  password: registrationPassword,
  confirm_password: registrationPassword,
};
const register = body => request('/api/auth/register', { body });

const invalid = await register({ ...registration, username: 'nom invalide', email: 'adresse-invalide' });
assert.equal(invalid.status, 400);
const invalidFields = await invalid.json();
assert.equal(invalidFields.username.length, 1);
assert.equal(invalidFields.email.length, 1);
const weak = await register({ ...registration, password: '123', confirm_password: 'different' });
assert.equal(weak.status, 400);
const weakFields = await weak.json();
assert.match(weakFields.password.join(' '), /caractères/);
assert.match(weakFields.confirm_password.join(' '), /ne correspondent pas/);

const created = await register({ ...registration, email: registration.email.toUpperCase() });
assert.equal(created.status, 201);
const profile = await created.json();
assert.equal(profile.email, registration.email);
assert.equal(profile.username, registration.username);
assert.equal(profile.full_name, registration.full_name);
assert.equal(typeof profile.id, 'number');
assert.equal(profile.password, undefined);

const duplicate = await register(registration);
assert.equal(duplicate.status, 400);
const duplicateFields = await duplicate.json();
assert.match(duplicateFields.username.join(' '), /déjà utilisé/);
assert.match(duplicateFields.email.join(' '), /déjà utilisée/);

const sharedEmail = { ...registration, email: 'shared-' + registration.email };
const concurrent = await Promise.all([
  register({ ...sharedEmail, username: 'first-' + registrationId }),
  register({ ...sharedEmail, username: 'second-' + registrationId }),
]);
assert.deepEqual(concurrent.map(response => response.status).sort(), [201, 400]);
assert.match((await concurrent.find(response => response.status === 400).json()).email.join(' '), /déjà utilisée/);

const registeredLogin = await request('/api/auth/login', {
  body: { email: profile.email, password: registrationPassword },
});
assert.equal(registeredLogin.status, 200);
const { access_token: registeredAccess, refresh_token: registeredRefresh } = await registeredLogin.json();
const claims = JSON.parse(Buffer.from(registeredAccess.split('.')[1], 'base64url'));
assert.equal(claims.user_id, registration.username);
assert.equal(claims.sub, registration.username);
assert.equal(claims.email, registration.email);
assert.equal((await request('/api/auth/me', { token: registeredRefresh })).status, 401);
const me = await request('/api/auth/me', { token: registeredAccess });
assert.equal(me.status, 200);
assert.deepEqual(await me.json(), profile);
assert.equal((await request('/api/auth/refresh', { body: { refresh_token: registeredAccess } })).status, 401);
const refreshed = await request('/api/auth/refresh', { body: { refresh_token: registeredRefresh } });
assert.equal(refreshed.status, 200);
const refreshedAccess = (await refreshed.json()).access_token;
const welcome = await Promise.all([request('/api/accounts', { token: refreshedAccess }),
  request('/api/accounts', { token: refreshedAccess })]);
assert.ok(welcome.every(response => response.status === 200));
const [welcomeFirst, welcomeSecond] = await Promise.all(welcome.map(response => response.json()));
assert.deepEqual(welcomeFirst, welcomeSecond);
assert.equal(welcomeFirst.length, 1);
assert.equal(welcomeFirst[0].balanceCents, 100_000);
assert.equal(welcomeFirst[0].currency, 'MAD');
const savings = await request('/api/accounts', { token: refreshedAccess, body: { type: 'SAVINGS' } });
assert.equal(savings.status, 201);
assert.equal((await savings.json()).balanceCents, 0);
const jwks = await request('/api/auth/jwks');
assert.equal((await jwks.json()).keys[0].kty, 'RSA');
assert.equal((await register({
  full_name: 'Utilisateur sans identifiant', email: 'anonymous-' + registration.email, password: registrationPassword,
})).status, 201);
console.log('Inscription, validation en français, unicité et connexion du nouvel utilisateur vérifiées.');

assert.equal((await login('salma', 'mot-de-passe-incorrect')).status, 401);
const salmaResponse = await login('salma');
const amineResponse = await login('amine');
assert.equal(salmaResponse.status, 200);
assert.equal(amineResponse.status, 200);
const salma = (await salmaResponse.json()).access;
const amine = (await amineResponse.json()).access;

if (process.argv.includes('--compose-tokens')) {
  const tokenCode = [
    'from datetime import timedelta',
    'from django.contrib.auth import get_user_model',
    'from rest_framework_simplejwt.tokens import AccessToken, RefreshToken',
    "user = get_user_model().objects.get(username='salma')",
    'token = AccessToken.for_user(user)',
    'token.set_exp(lifetime=timedelta(minutes=-10))',
    'print(token)',
    'print(RefreshToken.for_user(user))',
  ].join('; ');
  const tokens = execFileSync('docker', ['compose', 'exec', '-T', 'identity-service', 'python', 'manage.py',
    'shell', '--verbosity', '0', '-c', tokenCode], { encoding: 'utf8' }).trim().split(/\r?\n/).slice(-2);
  assert.equal(tokens.length, 2);
  for (const token of tokens) {
    assert.equal((await request('/api/accounts', { token })).status, 401);
  }
}

async function accounts(token) {
  const response = await request('/api/accounts', { token });
  assert.equal(response.status, 200);
  return Object.fromEntries((await response.json()).map(account => [account.number, account.balanceCents]));
}

const beforeSalma = await accounts(salma);
const beforeAmine = await accounts(amine);
assert.deepEqual(Object.keys(beforeSalma), ['EB-100001', 'EB-100002']);
assert.deepEqual(Object.keys(beforeAmine), ['EB-200001']);
assert.equal((await request('/api/accounts/EB-200001/operations', { token: salma })).status, 403);

function transfer(token, body, key = randomUUID()) {
  return request('/api/transfers', { token, body, key });
}

const payment = { source: 'EB-100001', destination: 'EB-200001', amountCents: 12510 };
assert.equal((await transfer(amine, payment)).status, 403);
assert.equal((await transfer(salma, { ...payment, amountCents: 0 })).status, 400);
assert.equal((await transfer(salma, { ...payment, amountCents: 10.5 })).status, 400);
assert.equal((await transfer(salma, { ...payment, amountCents: beforeSalma[payment.source] + 1 })).status, 409);
const key = randomUUID();
const canonicalPayment = {
  fromAccountId: payment.source, toAccountNumber: payment.destination, amount: 125.10, description: 'Test de virement',
};
const responses = await Promise.all([transfer(salma, canonicalPayment, key), transfer(salma, canonicalPayment, key)]);
const receipts = await Promise.all(responses.map(async response => {
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}));
assert.equal(receipts[0].reference, receipts[1].reference);
assert.equal((await transfer(salma, { ...payment, amountCents: 1 }, key)).status, 409);
assert.equal((await accounts(salma))[payment.source], beforeSalma[payment.source] - payment.amountCents);
assert.equal((await accounts(amine))[payment.destination], beforeAmine[payment.destination] + payment.amountCents);
const aggregate = await request('/api/transfers', { token: salma });
assert.equal(aggregate.status, 200);
const aggregateEntry = (await aggregate.json()).find(item => item.reference === receipts[0].reference);
assert.equal(aggregateEntry.description, canonicalPayment.description);
assert.equal(aggregateEntry.accountNumber, payment.source);
for (const [account, token, amount] of [[payment.source, salma, -12510], [payment.destination, amine, 12510]]) {
  const response = await request('/api/accounts/' + account + '/operations', { token });
  assert.equal(response.status, 200);
  const matches = (await response.json()).filter(item => item.reference === receipts[0].reference);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].amountCents, amount);
}

const source = 'EB-100002';
const amountCents = Math.floor(beforeSalma[source] / 2) + 1;
const simultaneous = await Promise.all(['EB-100001', 'EB-200001'].map(
  destination => transfer(salma, { source, destination, amountCents }),
));
assert.deepEqual(simultaneous.map(response => response.status).sort(), [200, 409]);
assert.equal((await accounts(salma))[source], beforeSalma[source] - amountCents);
console.log('Connexion, contrôle des accès, débit/crédit, historique, concurrence et idempotence vérifiés.');
