import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, checkinsTable } from '../db/schema';
import { getUserCheckins } from '../handlers/get_user_checkins';
import { eq } from 'drizzle-orm';

describe('getUserCheckins', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for user with no checkins', async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const result = await getUserCheckins(userId);

    expect(result).toEqual([]);
  });

  it('should return checkins for a specific user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    // Create test checkin
    const checkinResult = await db.insert(checkinsTable)
      .values({
        user_id: userId,
        venue_id: venueId
      })
      .returning()
      .execute();

    const result = await getUserCheckins(userId);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(checkinResult[0].id);
    expect(result[0].user_id).toEqual(userId);
    expect(result[0].venue_id).toEqual(venueId);
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should return multiple checkins ordered by most recent first', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test venues
    const venue1Result = await db.insert(venuesTable)
      .values({
        name: 'Test Venue 1',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venue2Result = await db.insert(venuesTable)
      .values({
        name: 'Test Venue 2',
        address: '456 Test Ave',
        category: 'coffee_shop',
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venue1Id = venue1Result[0].id;
    const venue2Id = venue2Result[0].id;

    // Create first checkin (older)
    const firstCheckin = await db.insert(checkinsTable)
      .values({
        user_id: userId,
        venue_id: venue1Id
      })
      .returning()
      .execute();

    // Wait a moment to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    // Create second checkin (newer)
    const secondCheckin = await db.insert(checkinsTable)
      .values({
        user_id: userId,
        venue_id: venue2Id
      })
      .returning()
      .execute();

    const result = await getUserCheckins(userId);

    expect(result).toHaveLength(2);
    // Should be ordered by most recent first
    expect(result[0].id).toEqual(secondCheckin[0].id);
    expect(result[1].id).toEqual(firstCheckin[0].id);
    expect(result[0].created_at.getTime()).toBeGreaterThanOrEqual(result[1].created_at.getTime());
  });

  it('should only return checkins for the specified user', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hash123',
        name: 'User 1'
      })
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hash456',
        name: 'User 2'
      })
      .returning()
      .execute();

    const user1Id = user1Result[0].id;
    const user2Id = user2Result[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user1Id
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    // Create checkins for both users
    await db.insert(checkinsTable)
      .values([
        {
          user_id: user1Id,
          venue_id: venueId
        },
        {
          user_id: user2Id,
          venue_id: venueId
        }
      ])
      .execute();

    const result = await getUserCheckins(user1Id);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(user1Id);
  });

  it('should handle non-existent user gracefully', async () => {
    const nonExistentUserId = 999999;

    const result = await getUserCheckins(nonExistentUserId);

    expect(result).toEqual([]);
  });

  it('should verify checkin data saved to database correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();

    const venueId = venueResult[0].id;

    // Create test checkin
    await db.insert(checkinsTable)
      .values({
        user_id: userId,
        venue_id: venueId
      })
      .execute();

    // Verify via handler
    const handlerResult = await getUserCheckins(userId);

    // Verify via direct database query
    const directResult = await db.select()
      .from(checkinsTable)
      .where(eq(checkinsTable.user_id, userId))
      .execute();

    expect(handlerResult).toHaveLength(1);
    expect(directResult).toHaveLength(1);
    expect(handlerResult[0].id).toEqual(directResult[0].id);
    expect(handlerResult[0].user_id).toEqual(userId);
    expect(handlerResult[0].venue_id).toEqual(venueId);
    expect(handlerResult[0].created_at).toBeInstanceOf(Date);
  });
});