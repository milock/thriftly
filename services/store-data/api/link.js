/**
 * Hands out short-lived links to the store data, so no storage key has to be copied anywhere.
 * Deployed twice by itself: as the Vercel project "thriftly-store-data" for the private data, and
 * as "thriftly-store-photos" for the photos, which everybody can see (PHOTO_STORE=1).
 * Callers prove who they are with the sign-in GitHub gives this repository's summary job, or the
 * one Vercel gives every build of the site, which may only read.
 */
import {createHash, timingSafeEqual} from 'node:crypto';
import {issueSignedToken, presignUrl} from '@vercel/blob';
import {createRemoteJWKSet, jwtVerify} from 'jose';

const FILES = ['listings.tar.gz', 'summaries.json.gz', 'photos.json.gz'];
const REPOSITORY_ID = '1245190253';
const WORKFLOW = 'milock/thriftly/.github/workflows/write-summaries.yml@';
const REFS = ['refs/heads/main'];
const ISSUER = 'https://token.actions.githubusercontent.com';
const githubKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));
const TEAM = 'mikejlock-7959s-projects', SITE_ISSUER = `https://oidc.vercel.com/${TEAM}`;
const siteKeys = createRemoteJWKSet(new URL(`${SITE_ISSUER}/.well-known/jwks`));

/** A one-day key for the first upload: only its hash is kept, and it stops working by itself. */
function firstUpload(token) {
  const {FIRST_UPLOAD_SHA256: hash, FIRST_UPLOAD_UNTIL: until} = process.env;
  if (!/^[0-9a-f]{64}$/.test(hash ?? '') || !(Date.now() < Number(until))) return false;
  return timingSafeEqual(createHash('sha256').update(token).digest(), Buffer.from(hash, 'hex'));
}

async function summaryJob(token) {
  try {
    const {payload} = await jwtVerify(token, githubKeys, {issuer: ISSUER, audience: 'thriftly-store-data', algorithms: ['RS256']});
    return payload.repository_id === REPOSITORY_ID && REFS.includes(payload.ref)
      && payload.workflow_ref === WORKFLOW + payload.ref && ['push', 'schedule', 'workflow_dispatch'].includes(payload.event_name);
  } catch { return false; }
}

async function siteBuild(token) {
  try {
    const {payload} = await jwtVerify(token, siteKeys, {issuer: SITE_ISSUER, audience: `https://vercel.com/${TEAM}`, algorithms: ['RS256']});
    return ['production', 'preview'].some(environment => payload.sub === `owner:${TEAM}:project:goodwill-locator:environment:${environment}`);
  } catch { return false; }
}

export async function POST(request) {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  const {file, operation} = await request.json().catch(() => ({}));
  const reads = operation === 'get' && !process.env.PHOTO_STORE;
  // The summary job reads everything but saves only what it writes. Listings and photos need the upload key.
  const saves = operation === 'put' && file === 'summaries.json.gz' && !process.env.PHOTO_STORE;
  if (!token || !(firstUpload(token) || ((reads || saves) && await summaryJob(token)) || (reads && await siteBuild(token)))) return Response.json({error: 'Not allowed'}, {status: 401});
  if (process.env.PHOTO_STORE) {
    // Thousands of small files: the caller signs each upload itself, for an hour.
    if (operation !== 'put-photos') return Response.json({error: 'Unknown operation'}, {status: 400});
    const signed = await issueSignedToken({pathname: '*', operations: ['put'], validUntil: Date.now() + 60 * 60_000, allowedContentTypes: ['image/webp'], maximumSizeInBytes: 2_000_000});
    return Response.json(signed, {headers: {'Cache-Control': 'no-store'}});
  }
  if (!FILES.includes(file) || !['get', 'put'].includes(operation)) return Response.json({error: 'Unknown file or operation'}, {status: 400});
  const validUntil = Date.now() + 10 * 60_000;
  const signed = await issueSignedToken({pathname: file, operations: [operation], validUntil});
  const {presignedUrl} = await presignUrl(signed, operation === 'put'
    ? {access: 'private', operation, pathname: file, validUntil, allowOverwrite: true}
    : {access: 'private', operation, pathname: file, validUntil, useCache: false});
  return Response.json({url: presignedUrl}, {headers: {'Cache-Control': 'no-store'}});
}
