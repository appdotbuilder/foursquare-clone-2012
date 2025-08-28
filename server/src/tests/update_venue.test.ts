import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable } from '../db/schema';
import { type UpdateVenueInput } from '../schema';
import { updateVenue } from '../handlers/update_venue';
import { eq } from 'drizzle-orm';

describe('updateVenue', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update venue when user is the creator', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Original Venue',
        address: 'Original Address',
        category: 'restaurant',
        latitude: 40.7128,
        longitude: -74.0060,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Update venue
    const updateInput: UpdateVenueInput = {
      id: venueId,
      name: 'Updated Venue',
      address: 'Updated Address',
      category: 'coffee_shop',
      latitude: 41.8781,
      longitude: -87.6298
    };

    const result = await updateVenue(userId, updateInput);

    // Verify updated fields
    expect(result.id).toEqual(venueId);
    expect(result.name).toEqual('Updated Venue');
    expect(result.address).toEqual('Updated Address');
    expect(result.category).toEqual('coffee_shop');
    expect(result.latitude).toEqual(41.8781);
    expect(result.longitude).toEqual(-87.6298);
    expect(result.created_by_user_id).toEqual(userId);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > result.created_at).toBe(true);
  });

  it('should update only specified fields', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Original Venue',
        address: 'Original Address',
        category: 'restaurant',
        latitude: 40.7128,
        longitude: -74.0060,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Update only name and category
    const updateInput: UpdateVenueInput = {
      id: venueId,
      name: 'Updated Venue Name',
      category: 'bar'
    };

    const result = await updateVenue(userId, updateInput);

    // Verify only specified fields changed
    expect(result.name).toEqual('Updated Venue Name');
    expect(result.category).toEqual('bar');
    // Original values should remain
    expect(result.address).toEqual('Original Address');
    expect(result.latitude).toEqual(40.7128);
    expect(result.longitude).toEqual(-74.0060);
    expect(result.created_by_user_id).toEqual(userId);
  });

  it('should handle null coordinates update', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test venue with coordinates
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: 'Test Address',
        category: 'restaurant',
        latitude: 40.7128,
        longitude: -74.0060,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Update coordinates to null
    const updateInput: UpdateVenueInput = {
      id: venueId,
      latitude: null,
      longitude: null
    };

    const result = await updateVenue(userId, updateInput);

    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
    // Other fields should remain unchanged
    expect(result.name).toEqual('Test Venue');
    expect(result.address).toEqual('Test Address');
    expect(result.category).toEqual('restaurant');
  });

  it('should save changes to database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Original Venue',
        address: 'Original Address',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Update venue
    const updateInput: UpdateVenueInput = {
      id: venueId,
      name: 'Database Updated Venue',
      address: 'Database Updated Address'
    };

    await updateVenue(userId, updateInput);

    // Verify changes persisted to database
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(venues).toHaveLength(1);
    expect(venues[0].name).toEqual('Database Updated Venue');
    expect(venues[0].address).toEqual('Database Updated Address');
    expect(venues[0].category).toEqual('restaurant'); // Unchanged
  });

  it('should throw error when venue does not exist', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    const updateInput: UpdateVenueInput = {
      id: 99999, // Non-existent venue ID
      name: 'Updated Name'
    };

    await expect(updateVenue(userId, updateInput)).rejects.toThrow(
      /venue not found or you do not have permission/i
    );
  });

  it('should throw error when user is not the venue creator', async () => {
    // Create test users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashedpassword',
        name: 'User 1'
      })
      .returning()
      .execute();
    const user1Id = user1Result[0].id;

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashedpassword',
        name: 'User 2'
      })
      .returning()
      .execute();
    const user2Id = user2Result[0].id;

    // Create venue by user1
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'User 1 Venue',
        address: 'Test Address',
        category: 'restaurant',
        created_by_user_id: user1Id
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Try to update venue as user2
    const updateInput: UpdateVenueInput = {
      id: venueId,
      name: 'Unauthorized Update'
    };

    await expect(updateVenue(user2Id, updateInput)).rejects.toThrow(
      /venue not found or you do not have permission/i
    );
  });

  it('should handle all venue categories', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: 'Test Address',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    const categories = ['coffee_shop', 'bar', 'park', 'home', 'shop', 'entertainment', 'other'] as const;

    for (const category of categories) {
      const updateInput: UpdateVenueInput = {
        id: venueId,
        category: category
      };

      const result = await updateVenue(userId, updateInput);
      expect(result.category).toEqual(category);
    }
  });
});