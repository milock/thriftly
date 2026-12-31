import {expect, it} from 'vitest';
import {distinctPlaces} from '@/lib/store-names';
import type {Store} from '@/lib/types';

const store = (id: string, name: string, locality: string, street?: string, neighborhood?: string): Store =>
  ({id, name, locality, street, neighborhood, location: {lat: 0, lon: 0}});
const places = (...stores: Store[]) => Object.fromEntries(distinctPlaces(stores));

it('leaves a name that nobody shares alone', () => {
  expect(places(store('a', 'Humble Heart', 'San Diego', '1 Main St'), store('b', 'Second Act', 'San Diego', '2 Main St'))).toEqual({});
});

it('uses the town when no other store of that name is in it', () => {
  expect(places(store('a', 'Second Act', 'La Jolla', '1 Main St'), store('b', 'Second Act', 'Poway', '2 Main St')))
    .toEqual({a: {text: 'La Jolla', is: 'locality'}, b: {text: 'Poway', is: 'locality'}});
});

it('uses the street when the town is shared, and the neighborhood when it is known', () => {
  expect(places(store('a', 'Second Act', 'San Diego', '1 Main St'), store('b', 'Second Act', 'San Diego', '2 Oak Ave', 'North Park')))
    .toEqual({a: {text: '1 Main St', is: 'street'}, b: {text: 'North Park', is: 'neighborhood'}});
});

it('says nothing when it knows nothing', () => {
  expect(distinctPlaces([{...store('a', 'Second Act', ''), locality: undefined}, store('b', 'Second Act', '')]).size).toBe(0);
});
