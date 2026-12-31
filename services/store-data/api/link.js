/**
 * Hands out ten-minute links to the private store data, so no storage key has to be copied
 * anywhere. Deployed by itself as the Vercel project "thriftly-store-data".
 * Callers prove who they are with the sign-in GitHub gives this repository's jobs.
 */
import {createHash, timingSafeEqual} from 'node:crypto';
import {issueSignedToken, presignUrl} from '@vercel/blob';
import {createRemoteJWKSet, jwtVerify} from 'jose';

/** Each job reaches only its own files. */
const JOBS = {'write-summaries.yml': ['listings.tar.gz', 'summaries.json.gz'], 'search-index.yml': ['search-index.json.gz']};
const REPOSITORY_ID = '1245190253';
const WORKFLOWS = 'milock/thriftly/.github/workflows/';
const REFS = ['refs/heads/main', 'refs/heads/claude/sharp-cannon-ft5k6e'];
const ISSUER = 'https://token.actions.githubusercontent.com';
const githubKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

/** A one-day key for the first upload: only its hash is kept, and it stops working by itself. */
function firstUpload(token) {
  const {FIRST_UPLOAD_SHA256: hash, FIRST_UPLOAD_UNTIL: until} = process.env;
  if (!/^[0-9a-f]{64}$/.test(hash ?? '') || !(Date.now() < Number(until))) return false;
  return timingSafeEqual(createHash('sha256').update(token).digest(), Buffer.from(hash, 'hex'));
}

/** The files this GitHub job may use, or none. */
async function jobFiles(token) {
  try {
    const {payload} = await jwtVerify(token, githubKeys, {issuer: ISSUER, audience: 'thriftly-store-data', algorithms: ['RS256']});
    if (payload.repository_id !== REPOSITORY_ID || !REFS.includes(payload.ref) || !['push', 'schedule', 'workflow_dispatch'].includes(payload.event_name)) return [];
    return Object.entries(JOBS).find(([name]) => payload.workflow_ref === `${WORKFLOWS}${name}@${payload.ref}`)?.[1] ?? [];
  } catch { return []; }
}

export async function POST(request) {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  const files = !token ? [] : firstUpload(token) ? JOBS['write-summaries.yml'] : await jobFiles(token);
  if (!files.length) return Response.json({error: 'Not allowed'}, {status: 401});
  const {file, operation} = await request.json().catch(() => ({}));
  if (!files.includes(file) || !['get', 'put'].includes(operation)) return Response.json({error: 'Unknown file or operation'}, {status: 400});
  const validUntil = Date.now() + 10 * 60_000;
  const signed = await issueSignedToken({pathname: file, operations: [operation], validUntil});
  const {presignedUrl} = await presignUrl(signed, operation === 'put'
    ? {access: 'private', operation, pathname: file, validUntil, allowOverwrite: true}
    : {access: 'private', operation, pathname: file, validUntil, useCache: false});
  return Response.json({url: presignedUrl}, {headers: {'Cache-Control': 'no-store'}});
}
