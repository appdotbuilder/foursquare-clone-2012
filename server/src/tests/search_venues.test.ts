import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable } from '../db/schema';
import { type SearchVenuesInput } from '../schema';
import { searchVenues } from '../handlers/search_venues';

// Test data
const testUser = {
  email: 'testuser@example.com',
  password_hash: 'hashedpassword',
  name: 'Test User'
};

const testVenues = [
  {
    name: 'Pizza Palace',
    address: '123 Main Street',
    category: 'restaurant' as const,
    latitude: 40.7128,
    longitude: -74.0060,
    created_by_user_id: 1
  },
  {
    name: 'Coffee Corner',
    address: '456 Oak Avenue',
    category: 'coffee_shop' as const,
    latitude: 40.7589,
    longitude: -73.9851,
    created_by_user_id: 1
  },
  {
    name: 'Central Park',
    address: '789 Park Lane',
    category: 'park' as const,
    latitude: null,
    longitude: null,
    created_by_user_id: 1
  },
  {
    name: 'Main Street Bar',
    address: '321 Main Street',
    category: 'bar' as const,
    latitude: 40.7505,
    longitude: -73.9934,
    created_by_user_id: 1
  },
  {
    name: 'Sports Bar',
    address: '555 Park Avenue',
    category: 'bar' as const,
    latitude: 40.7614,
    longitude: -73.9776,
    created_by_user_id: 1
  }
];

describe('searchVenues', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  beforeEach(async () => {
    // Create test user first (required for venue foreign key)
    await db.insert(usersTable).values(testUser).execute();
    
    // Create test venues
    await db.insert(venuesTable).values(testVenues).execute();
  });

  it('should return all venues when no filters provided', async () => {
    const input: SearchVenuesInput = {};
    const result = await searchVenues(input);

    expect(result).toHaveLength(5);
    expect(result[0].name).toEqual('Pizza Palace');
    expect(result[0].category).toEqual('restaurant');
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should search venues by name', async () => {
    const input: SearchVenuesInput = {
      query: 'Pizza'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Pizza Palace');
    expect(result[0].address).toEqual('123 Main Street');
  });

  it('should search venues by address', async () => {
    const input: SearchVenuesInput = {
      query: 'Main Street'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(2);
    const names = result.map(v => v.name).sort();
    expect(names).toEqual(['Main Street Bar', 'Pizza Palace']);
  });

  it('should filter by category', async () => {
    const input: SearchVenuesInput = {
      category: 'restaurant'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Pizza Palace');
    expect(result[0].category).toEqual('restaurant');
  });

  it('should combine text search and category filter', async () => {
    const input: SearchVenuesInput = {
      query: 'Main Street',
      category: 'bar'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Main Street Bar');
    expect(result[0].category).toEqual('bar');
  });

  it('should limit results when limit is provided', async () => {
    const input: SearchVenuesInput = {
      limit: 2
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(2);
    expect(result.every(v => v.id && v.name && v.category)).toBe(true);
  });

  it('should handle case-insensitive search', async () => {
    const input: SearchVenuesInput = {
      query: 'PIZZA'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Pizza Palace');
  });

  it('should handle partial matches', async () => {
    const input: SearchVenuesInput = {
      query: 'Park'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(2);
    const names = result.map(v => v.name).sort();
    expect(names).toEqual(['Central Park', 'Sports Bar']);
  });

  it('should return empty array when no matches found', async () => {
    const input: SearchVenuesInput = {
      query: 'Nonexistent Place'
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(0);
  });

  it('should handle empty query string', async () => {
    const input: SearchVenuesInput = {
      query: ''
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(5); // Should return all venues like no query
  });

  it('should handle whitespace-only query', async () => {
    const input: SearchVenuesInput = {
      query: '   '
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(5); // Should return all venues like no query
  });

  it('should return venues with all required fields', async () => {
    const input: SearchVenuesInput = {
      limit: 1
    };
    const result = await searchVenues(input);

    expect(result).toHaveLength(1);
    const venue = result[0];
    
    expect(venue.id).toBeDefined();
    expect(typeof venue.name).toBe('string');
    expect(typeof venue.address).toBe('string');
    expect(venue.category).toBeDefined();
    expect(venue.created_by_user_id).toBe(1);
    expect(venue.created_at).toBeInstanceOf(Date);
    expect(venue.updated_at).toBeInstanceOf(Date);
    
    // Nullable fields should be handled correctly
    expect(venue.latitude === null || typeof venue.latitude === 'number').toBe(true);
    expect(venue.longitude === null || typeof venue.longitude === 'number').toBe(true);
  });
});