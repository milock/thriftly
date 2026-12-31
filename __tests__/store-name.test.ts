import {describe, expect, it} from 'vitest';
import {tidyStoreName} from '@/lib/store-name';

describe('store names in capitals', () => {
  it.each([
    ['MIDWAY THRIFT STORE', 'Midway Thrift Store'],
    ['FAMILY PRAYER CENTER AND THRIFT STORE', 'Family Prayer Center and Thrift Store'],
    ['THE REFINDERY ON MCCALLIE', 'The Refindery on Mccallie'],
    ["ANNA'S FASHION STUDIO", "Anna's Fashion Studio"],
    ["O'BRIEN THRIFT", "O'Brien Thrift"],
    ['B&R SEGUNDA THRIFT STORE', 'B&R Segunda Thrift Store'],
    ['USED GOOD THRIFT STORE LLC', 'Used Good Thrift Store LLC'],
    ['AMVETS THRIFT STORE', 'AMVETS Thrift Store'],
    ['OB THRIFT STORE', 'OB Thrift Store'],
    ['2ND AVE THRIFT', '2nd Ave Thrift'],
    ['HIGH-END RESALE', 'High-End Resale'],
    ['GOODWILL', 'Goodwill'],
    ['BIG ASH', 'Big Ash'],
    ['LOS AZTECAS', 'Los Aztecas'],
    ['RETROFIT LA', 'Retrofit LA'],
    ['FORT WAYNE (IN) REHABILITATION CENTER', 'Fort Wayne (IN) Rehabilitation Center'],
  ])('%s', (before, after) => expect(tidyStoreName(before)).toBe(after));
  it.each(['OB Thrift Store', 'eBay Finds', 'HRVNTG', 'DAV', 'DAV Thrift Store', 'Out of the Closet'])('leaves %s alone', name => expect(tidyStoreName(name)).toBe(name));
});
