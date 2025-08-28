import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable } from '../db/schema';
import { getVenue } from '../handlers/get_venue';
import { eq } from 'drizzle-orm';

describe('getVenue', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return venue when it exists', async () => {
    // Create a test user first (required for foreign key)
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test Street',
        category: 'restaurant',
        latitude: 40.7128,
        longitude: -74.0060,
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    // Test getting the venue
    const result = await getVenue(venueId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(venueId);
    expect(result!.name).toEqual('Test Venue');
    expect(result!.address).toEqual('123 Test Street');
    expect(result!.category).toEqual('restaurant');
    expect(result!.latitude).toEqual(40.7128);
    expect(result!.longitude).toEqual(-74.0060);
    expect(result!.created_by_user_id).toEqual(userId);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return venue with null coordinates', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test2@example.com',
        password_hash: 'hashed_password',
        name: 'Test User 2'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create venue without coordinates
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Venue Without Coords',
        address: '456 Another Street',
        category: 'coffee_shop',
        latitude: null,
        longitude: null,
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    const result = await getVenue(venueId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(venueId);
    expect(result!.name).toEqual('Venue Without Coords');
    expect(result!.address).toEqual('456 Another Street');
    expect(result!.category).toEqual('coffee_shop');
    expect(result!.latitude).toBeNull();
    expect(result!.longitude).toBeNull();
    expect(result!.created_by_user_id).toEqual(userId);
  });

  it('should return null when venue does not exist', async () => {
    const result = await getVenue(99999);
    expect(result).toBeNull();
  });

  it('should verify venue exists in database after creation', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test3@example.com',
        password_hash: 'hashed_password',
        name: 'Test User 3'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Database Test Venue',
        address: '789 Database Street',
        category: 'bar',
        latitude: 51.5074,
        longitude: -0.1278,
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    // Get venue through handler
    const handlerResult = await getVenue(venueId);

    // Verify by querying database directly
    const dbResult = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(handlerResult).not.toBeNull();
    expect(dbResult).toHaveLength(1);
    expect(handlerResult!.name).toEqual(dbResult[0].name);
    expect(handlerResult!.address).toEqual(dbResult[0].address);
    expect(handlerResult!.category).toEqual(dbResult[0].category);
    
    // Verify numeric conversion
    expect(typeof handlerResult!.latitude).toBe('number');
    expect(typeof handlerResult!.longitude).toBe('number');
    expect(handlerResult!.latitude).toEqual(51.5074);
    expect(handlerResult!.longitude).toEqual(-0.1278);
  });

  it('should handle different venue categories', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test4@example.com',
        password_hash: 'hashed_password',
        name: 'Test User 4'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const categories = ['restaurant', 'coffee_shop', 'bar', 'park', 'home', 'shop', 'entertainment', 'other'] as const;

    for (const category of categories) {
      // Create venue with specific category
      const venueResult = await db.insert(venuesTable)
        .values({
          name: `${category} venue`,
          address: `${category} address`,
          category: category,
          created_by_user_id: userId
        })
        .returning()
        .execute();

      const result = await getVenue(venueResult[0].id);

      expect(result).not.toBeNull();
      expect(result!.category).toEqual(category);
      expect(result!.name).toEqual(`${category} venue`);
    }
  });
});