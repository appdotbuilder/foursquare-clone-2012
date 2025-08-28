import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable } from '../db/schema';
import { deleteVenue } from '../handlers/delete_venue';
import { eq } from 'drizzle-orm';

describe('deleteVenue', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a venue when user is the creator', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create a test venue by this user
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Restaurant',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    
    const venueId = venueResult[0].id;

    // Delete the venue
    const result = await deleteVenue(userId, venueId);

    // Should return true indicating successful deletion
    expect(result).toBe(true);

    // Verify the venue is actually deleted from database
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(venues).toHaveLength(0);
  });

  it('should not delete a venue when user is not the creator', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'creator@example.com',
        password_hash: 'hashed_password',
        name: 'Creator User'
      })
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'other@example.com',
        password_hash: 'hashed_password',
        name: 'Other User'
      })
      .returning()
      .execute();
    
    const creatorId = user1Result[0].id;
    const otherId = user2Result[0].id;

    // Create a venue by user1
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Creator Restaurant',
        address: '456 Creator St',
        category: 'restaurant',
        created_by_user_id: creatorId
      })
      .returning()
      .execute();
    
    const venueId = venueResult[0].id;

    // Try to delete the venue as user2 (not the creator)
    const result = await deleteVenue(otherId, venueId);

    // Should return false indicating no deletion occurred
    expect(result).toBe(false);

    // Verify the venue still exists in database
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(venues).toHaveLength(1);
    expect(venues[0].name).toBe('Creator Restaurant');
  });

  it('should return false when venue does not exist', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;
    const nonExistentVenueId = 99999;

    // Try to delete non-existent venue
    const result = await deleteVenue(userId, nonExistentVenueId);

    // Should return false since no venue was deleted
    expect(result).toBe(false);
  });

  it('should handle venue with related data correctly', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create a test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue with Data',
        address: '789 Test Ave',
        category: 'coffee_shop',
        created_by_user_id: userId,
        latitude: 40.7128,
        longitude: -74.0060
      })
      .returning()
      .execute();
    
    const venueId = venueResult[0].id;

    // Delete the venue
    const result = await deleteVenue(userId, venueId);

    // Should successfully delete
    expect(result).toBe(true);

    // Verify deletion
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(venues).toHaveLength(0);
  });

  it('should validate user and venue ID types', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    const userId = userResult[0].id;

    // Create a test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'bar',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    
    const venueId = venueResult[0].id;

    // Test with valid IDs
    const result = await deleteVenue(userId, venueId);
    expect(result).toBe(true);

    // Verify deletion
    const venues = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    expect(venues).toHaveLength(0);
  });
});