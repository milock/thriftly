import {describe,it,expect,vi} from 'vitest';
import {parseAtpStores,describeStateCoverage,type AtpSnapshot} from '@/lib/atp-stores';
import type {StoreCoordinateCorrection} from '@/lib/store-coordinate-integrity';
import {assertSourceSnapshot,isAcceptedSourceUnchanged} from '@/lib/refresh-quality';
const snapshot=(categories:string):AtpSnapshot=>({sourceUrl:'https://example.com/goodwill.geojson',sourceUpdatedAt:'2026-10-11T16:21:48Z',fetchedAt:'2026-11-04T00:00:00Z',sha256:'hash',runId:'run',data:{features:[{geometry:{type:'Point',coordinates:[-73.98,40.75]},properties:{ref:'stable-guid','addr:country':'US','addr:state':'NY','addr:city':'New York','addr:street_address':'1 Main Street',shop:'charity',store_categories:categories}}]}});
describe('ATP service categories',()=>{
 it('excludes donation-only sites despite generic charity shop tags',()=>{
  const result=parseAtpStores(snapshot('Donation Center'));
  expect(result.stores).toHaveLength(0);expect(result.review[0].facilityType).toBe('donation');
 });
 it('retains mixed retail and donations, and identifies outlets',()=>{
  expect(parseAtpStores(snapshot('Donation Center,Retail Store')).stores[0].facilityType).toBe('retail');
  const store=parseAtpStores(snapshot('Retail Store,Outlet Store')).stores[0];
  expect(store.facilityType).toBe('outlet');expect(store.timezone).toBe('America/New_York');
  expect(store.sourceTags?.store_categories).toBe('Retail Store,Outlet Store');
  expect(store.provenance?.sourceUpdatedAt).toBe('2026-10-11T16:21:48Z');
 });
 it('preserves a confidently matched legacy identity but never a warehouse identity',()=>{
  const old={id:'node/123',name:'Goodwill',street:'1 Main St',location:{lat:40.75,lon:-73.98},facilityType:'retail' as const};
  expect(parseAtpStores(snapshot('Retail Store'),[old]).stores[0].id).toBe('node/123');
  expect(parseAtpStores(snapshot('Retail Store'),[{...old,facilityType:'warehouse'}]).stores[0].id).toBe('goodwill/stable-guid');
 });
 it('rejects missing categories and non-US facilities',()=>{
  expect(parseAtpStores(snapshot('')).stores).toHaveLength(0);
  const data=snapshot('Retail Store');data.data.features[0].properties['addr:country']='CA';
  expect(parseAtpStores(data).stores).toHaveLength(0);
 });
 it('retains suspect upstream rows in review without publishing their pins',()=>{
  const data=snapshot('Retail Store');
  const feature=data.data.features[0];
  feature.geometry!.coordinates=[-106.5348,38.7946];
  let result=parseAtpStores(data);
  expect(result.stores).toHaveLength(0);
  expect(result.review[0]).toMatchObject({location:{lat:38.7946,lon:-106.5348},sourceTags:{coordinateReviewReason:'shared-source-placeholder-coordinate'}});

  feature.geometry!.coordinates=[-82.94662,42.33794];
  feature.properties['addr:state']='MI';
  feature.properties['addr:postcode']='N8S 3L6';
  result=parseAtpStores(data);
  expect(result.stores).toHaveLength(0);
  expect(result.review[0].sourceTags?.coordinateReviewReason).toBe('canadian-postal-code-in-us-feed');

  const beeCaves=snapshot('Retail Store');
  Object.assign(beeCaves.data.features[0].properties,{
   ref:'c683e06f-458a-e111-8dde-005056934050',
   'addr:state':'TX','addr:city':'Austin','addr:postcode':'78736','addr:street_address':'12400 Hwy 71 WBee Caves',
  });
  result=parseAtpStores(beeCaves);
  expect(result.stores).toHaveLength(0);
  expect(result.review[0].sourceTags?.coordinateReviewReason).toBe('retail-status-conflict-at-source-address');
 });
});
describe('placeholder pins with a reviewed correction',()=>{
 const placeholder=()=>{const data=snapshot('Donation Center,Retail Store');Object.assign(data.data.features[0],{geometry:{type:'Point',coordinates:[-106.5348,38.7946]}});
  Object.assign(data.data.features[0].properties,{ref:'dc-guid','addr:state':'DC','addr:city':'Washington','addr:postcode':'20002','addr:street_address':'1403 New York Avenue, NE'});return data;};
 const correction:StoreCoordinateCorrection={id:'goodwill/dc-guid',original:{lat:38.7946,lon:-106.5348},corrected:{lat:38.915949875787,lon:-76.9839186454},originalAddress:'1403 New York Avenue, NE, Washington, DC, 20002',sourceUrl:'https://example.org/census',verifiedAt:'2026-12-01T00:00:00Z'};
 it('withholds the placeholder pin without a correction and explains the empty state',()=>{
  const data=placeholder();const parsed=parseAtpStores(data);
  expect(parsed.stores).toHaveLength(0);
  expect(describeStateCoverage(data,'DC',parsed).records).toEqual([expect.objectContaining({ref:'dc-guid',categories:'Donation Center,Retail Store',withheldAs:'retail',coordinateReviewReason:'shared-source-placeholder-coordinate'})]);
 });
 it('publishes the store at the corrected pin with provenance',()=>{
  const [store]=parseAtpStores(placeholder(),[],new Map([[correction.id,correction]])).stores;
  expect(store).toMatchObject({id:'goodwill/dc-guid',region:'DC',location:correction.corrected,timezone:'America/New_York'});
  expect(store.sourceTags).toMatchObject({originalLatitude:'38.7946',originalLongitude:'-106.5348',coordinateSource:'https://example.org/census'});
  expect(store.sourceTags?.coordinateReviewReason).toBeUndefined();
 });
 it('fails closed when the source record drifts from the reviewed correction',()=>{
  const data=placeholder();data.data.features[0].properties['addr:street_address']='9 Other Street';
  expect(()=>parseAtpStores(data,[],new Map([[correction.id,correction]]))).toThrow(/review the source and correction/i);
 });
});
describe('source freshness',()=>{
 it('requires a deliberate bounded override for a verified older release',()=>{
  vi.spyOn(Date,'now').mockReturnValue(Date.parse('2026-11-04T00:00:00Z'));
  try {
   const candidate={sourceUpdatedAt:'2026-10-11T16:21:48Z',sha256:'hash',runId:'run'};
   expect(isAcceptedSourceUnchanged(candidate,{...candidate,partitions:[{sha256:'hash'}]})).toBe(true);
   expect(isAcceptedSourceUnchanged(candidate,{...candidate,partitions:[{sha256:'changed'}]})).toBe(false);
   expect(()=>isAcceptedSourceUnchanged({...candidate,sourceUpdatedAt:'2026-08-01T00:00:00Z'},{...candidate,sourceUpdatedAt:'2026-08-01T00:00:00Z',partitions:[{sha256:'hash'}]})).toThrow();
   expect(()=>assertSourceSnapshot('2026-10-11T16:21:48Z')).toThrow();
   expect(()=>assertSourceSnapshot('2026-10-11T16:21:48Z',{allowHistorical:true})).not.toThrow();
   expect(()=>assertSourceSnapshot('2026-08-31T00:00:00Z',{allowHistorical:true})).toThrow();
   expect(()=>assertSourceSnapshot('2026-11-05T00:00:00Z')).toThrow();
  } finally {vi.restoreAllMocks();}
 });
});
