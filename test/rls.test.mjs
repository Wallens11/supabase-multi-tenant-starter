import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const repositoryRoot = process.cwd()
const containerName = `supabase-starter-rls-${process.pid}`
const ownerId = '00000000-0000-0000-0000-000000000011'
const recipientId = '00000000-0000-0000-0000-000000000022'
const attackerId = '00000000-0000-0000-0000-000000000033'
const adminId = '00000000-0000-0000-0000-000000000044'
const memberId = '00000000-0000-0000-0000-000000000055'
const victimTenantId = '00000000-0000-0000-0000-000000000101'

function docker(args, options = {}) {
  const result = spawnSync('docker', args, { encoding: 'utf8', ...options })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

function psql(sql, { allowFailure = false } = {}) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', containerName, 'psql', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'],
    { encoding: 'utf8', input: sql }
  )

  if (!allowFailure) {
    assert.equal(result.status, 0, result.stderr)
  }

  return result
}

async function waitForDatabase() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const result = spawnSync('docker', ['exec', containerName, 'pg_isready', '-U', 'postgres', '-d', 'postgres'])
    const logs = docker(['logs', containerName])
    if (result.status === 0 && logs.includes('PostgreSQL init process complete; ready for start up.')) return
    await new Promise((resolve) => setTimeout(resolve, 250))
  }

  throw new Error('Local PostgreSQL test container did not become ready')
}

before(async () => {
  docker([
    'run', '--rm', '-d', '--name', containerName,
    '--network', 'none',
    '--tmpfs', '/var/lib/postgresql/data',
    '-e', 'POSTGRES_HOST_AUTH_METHOD=trust',
    'postgres:15-alpine',
  ])
  await waitForDatabase()

  psql(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text NOT NULL);
    CREATE ROLE authenticated;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
  `)

  const migrationDirectory = join(repositoryRoot, 'supabase', 'migrations')
  for (const migration of readdirSync(migrationDirectory).sort()) {
    psql(readFileSync(join(migrationDirectory, migration), 'utf8'))
  }

  psql(`
    INSERT INTO auth.users (id, email) VALUES
      ('${ownerId}', 'owner@example.test'),
      ('${recipientId}', 'recipient@example.test'),
      ('${attackerId}', 'attacker@example.test'),
      ('${adminId}', 'admin@example.test'),
      ('${memberId}', 'member@example.test');

    INSERT INTO tenants (id, name, slug) VALUES
      ('${victimTenantId}', 'Victim tenant', 'victim-tenant');

    INSERT INTO user_tenants (user_id, tenant_id, role) VALUES
      ('${ownerId}', '${victimTenantId}', 'owner'),
      ('${adminId}', '${victimTenantId}', 'admin'),
      ('${memberId}', '${victimTenantId}', 'member');
  `)
})

after(() => {
  spawnSync('docker', ['stop', containerName], { encoding: 'utf8' })
})

test('authenticated users cannot self-join an unrelated tenant as owner', () => {
  const result = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${attackerId}';
    INSERT INTO user_tenants (user_id, tenant_id, role)
    VALUES (auth.uid(), '${victimTenantId}', 'owner');
  `, { allowFailure: true })

  assert.notEqual(result.status, 0, 'direct owner membership insert must be rejected')
})

test('authenticated users cannot create tenants through direct table inserts', () => {
  const result = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${attackerId}';
    INSERT INTO tenants (name, slug) VALUES ('Unowned tenant', 'unowned-tenant');
  `, { allowFailure: true })

  assert.notEqual(result.status, 0, 'direct tenant insert must be rejected')
})

test('tenant admins cannot promote a member to owner through direct updates', () => {
  const result = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${adminId}';
    UPDATE user_tenants
    SET role = 'owner'
    WHERE user_id = '${memberId}' AND tenant_id = '${victimTenantId}';
  `, { allowFailure: true })

  assert.notEqual(result.status, 0, 'direct owner promotion must be rejected')
})

test('authenticated users create a tenant only through the owner-creating RPC', () => {
  const result = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${recipientId}';
    SELECT id, name, slug
    FROM create_tenant_with_owner('Recipient tenant', 'recipient-tenant');
  `)

  assert.match(result.stdout, /Recipient tenant\|recipient-tenant/)

  const membership = psql(`
    SELECT role
    FROM user_tenants
    WHERE user_id = '${recipientId}' AND tenant_id = (
      SELECT id FROM tenants WHERE slug = 'recipient-tenant'
    );
  `)

  assert.equal(membership.stdout.trim(), 'owner')
})

test('only the invited email can consume an invitation and it is marked used atomically', () => {
  psql(`
    INSERT INTO tenant_invitations (tenant_id, email, role, token, invited_by)
    VALUES ('${victimTenantId}', 'recipient@example.test', 'member', 'recipient-token', '${ownerId}');
  `)

  const attackerResult = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${attackerId}';
    SELECT accept_tenant_invitation('recipient-token');
  `, { allowFailure: true })

  assert.notEqual(attackerResult.status, 0, 'a different email must not consume the invite')

  const recipientResult = psql(`
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${recipientId}';
    SELECT accept_tenant_invitation('recipient-token');
  `)

  assert.equal(recipientResult.stdout.trim(), victimTenantId)

  const verification = psql(`
    SELECT invitation.used_by::text || '|' || membership.role
    FROM tenant_invitations invitation
    JOIN user_tenants membership
      ON membership.tenant_id = invitation.tenant_id
     AND membership.user_id = invitation.used_by
    WHERE invitation.token = 'recipient-token';
  `)

  assert.equal(verification.stdout.trim(), `${recipientId}|member`)
})
