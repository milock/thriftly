import {expect, it} from 'vitest';
import {photoWordsProblems} from '@/lib/photo-words';

it('keeps plain lines about a store photo and drops the rest', () => {
  for (const line of ['Brick storefront with a green awning and mannequins in the window', "Racks of men's shirts and children's shoes along a white wall"]) expect(photoWordsProblems(line)).toEqual([]);
  for (const line of ['NONE', 'Photo of a brick storefront with a green awning', 'Two women looking through racks of dresses', 'Storefront with a store sign and a group gathered at a ribbon cutting', 'Sign on a storefront reading call 555-123-4567 today', 'I cannot describe this picture for you today'])
    expect(photoWordsProblems(line), line).not.toEqual([]);
});
