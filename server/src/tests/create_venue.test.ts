import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { venuesTable, usersTable } from '../db/schema';
import { type CreateVenueInput } from '../schema';
import { createVenue } from '../handlers/create_venue';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashedpassword123',
  name: 'Test User'
};

// Test input data
const testVenueInput: CreateVenueInput = {
  name: 'Test Restaurant',
  address: '123 Main St, Test City',
  category: 'restaurant',
  latitude: 40.7128,
  longitude: -74.0060
};

const testVenueInputMinimal: CreateVenueInput = {
  name: 'Minimal Venue',
  address: '456 Side St, Test City',
  category: 'coffee_shop'
  // No latitude/longitude - should be handled as null
};

describe('createVenue', () => {
  let testUserId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create a test user first (venues require created_by_user_id)
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    testUserId = userResult[0].id;
  });

  afterEach(resetDB);

  it('should create a venue with full details', async () => {
    const result = await createVenue(testUserId, testVenueInput);

    // Verify returned venue structure
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.name).toEqual('Test Restaurant');
    expect(result.address).toEqual('123 Main St, Test City');
    expect(result.category).toEqual('restaurant');
    expect(result.latitude).toEqual(40.7128);
    expect(result.longitude).toEqual(-74.0060);
    expect(result.created_by_user_id).toEqual(testUserId);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a venue with minimal details (no coordinates)', async () => {
    const result = await createVenue(testUserId, testVenueInputMinimal);

    // Verify returned venue structure
    expect(result.id).toBeDefined();
    expect(result.name).toEqual('Minimal Venue');
    expect(result.address).toEqual('456 Side St, Test City');
    expect(result.category).toEqual('coffee_shop');
    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
    expect(result.created_by_user_id).toEqual(testUserId);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save venue to database correctly', async () => {
    const result = await createVenue(testUserId, testVenueInput);

    // Query database to verify venue was saved
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, result.id))
      .execute();

    expect(venues).toHaveLength(1);
    const savedVenue = venues[0];
    
    expect(savedVenue.name).toEqual('Test Restaurant');
    expect(savedVenue.address).toEqual('123 Main St, Test City');
    expect(savedVenue.category).toEqual('restaurant');
    expect(savedVenue.latitude).toEqual(40.7128);
    expect(savedVenue.longitude).toEqual(-74.0060);
    expect(savedVenue.created_by_user_id).toEqual(testUserId);
    expect(savedVenue.created_at).toBeInstanceOf(Date);
    expect(savedVenue.updated_at).toBeInstanceOf(Date);
  });

  it('should handle all venue categories', async () => {
    const categories = [
      'restaurant', 'coffee_shop', 'bar', 'park', 
      'home', 'shop', 'entertainment', 'other'
    ] as const;

    for (const category of categories) {
      const input: CreateVenueInput = {
        name: `Test ${category}`,
        address: `123 ${category} St`,
        category: category
      };

      const result = await createVenue(testUserId, input);
      expect(result.category).toEqual(category);
      expect(result.name).toEqual(`Test ${category}`);
    }
  });

  it('should handle coordinates as null when not provided', async () => {
    const inputWithoutCoords: CreateVenueInput = {
      name: 'No Coords Venue',
      address: '789 Unknown St',
      category: 'bar'
    };

    const result = await createVenue(testUserId, inputWithoutCoords);

    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();

    // Verify in database
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, result.id))
      .execute();

    expect(venues[0].latitude).toBeNull();
    expect(venues[0].longitude).toBeNull();
  });

  it('should fail when user does not exist', async () => {
    const nonExistentUserId = 99999;

    await expect(createVenue(nonExistentUserId, testVenueInput))
      .rejects.toThrow(/violates foreign key constraint/i);
  });

  it('should create multiple venues for the same user', async () => {
    const venue1 = await createVenue(testUserId, {
      name: 'First Venue',
      address: '100 First St',
      category: 'restaurant'
    });

    const venue2 = await createVenue(testUserId, {
      name: 'Second Venue', 
      address: '200 Second St',
      category: 'coffee_shop'
    });

    expect(venue1.id).not.toEqual(venue2.id);
    expect(venue1.created_by_user_id).toEqual(testUserId);
    expect(venue2.created_by_user_id).toEqual(testUserId);

    // Verify both exist in database
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.created_by_user_id, testUserId))
      .execute();

    expect(venues).toHaveLength(2);
  });
});