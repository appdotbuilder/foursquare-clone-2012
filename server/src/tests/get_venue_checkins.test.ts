import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, checkinsTable } from '../db/schema';
import { getVenueCheckins } from '../handlers/get_venue_checkins';

describe('getVenueCheckins', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for venue with no check-ins', async () => {
    // Create a user and venue first
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();

    const [venue] = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    const result = await getVenueCheckins(venue.id);

    expect(result).toEqual([]);
  });

  it('should return all check-ins for a venue ordered by most recent first', async () => {
    // Create a user and venue
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();

    const [venue] = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    // Create multiple check-ins with slight delays to ensure different timestamps
    const checkin1 = await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id
      })
      .returning()
      .execute();

    // Wait a bit to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    const checkin2 = await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id
      })
      .returning()
      .execute();

    await new Promise(resolve => setTimeout(resolve, 10));

    const checkin3 = await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id
      })
      .returning()
      .execute();

    const result = await getVenueCheckins(venue.id);

    expect(result).toHaveLength(3);
    
    // Verify basic structure
    result.forEach(checkin => {
      expect(checkin.id).toBeDefined();
      expect(checkin.user_id).toEqual(user.id);
      expect(checkin.venue_id).toEqual(venue.id);
      expect(checkin.created_at).toBeInstanceOf(Date);
    });

    // Verify ordering (most recent first)
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);

    // Verify the most recent check-in is first
    expect(result[0].id).toEqual(checkin3[0].id);
    expect(result[1].id).toEqual(checkin2[0].id);
    expect(result[2].id).toEqual(checkin1[0].id);
  });

  it('should return only check-ins for the specified venue', async () => {
    // Create users and venues
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();

    const [venue1] = await db.insert(venuesTable)
      .values({
        name: 'Venue 1',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    const [venue2] = await db.insert(venuesTable)
      .values({
        name: 'Venue 2',
        address: '456 Test Ave',
        category: 'coffee_shop',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    // Create check-ins for both venues
    await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue1.id
      })
      .execute();

    await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue1.id
      })
      .execute();

    await db.insert(checkinsTable)
      .values({
        user_id: user.id,
        venue_id: venue2.id
      })
      .execute();

    // Get check-ins for venue1 only
    const result = await getVenueCheckins(venue1.id);

    expect(result).toHaveLength(2);
    result.forEach(checkin => {
      expect(checkin.venue_id).toEqual(venue1.id);
    });
  });

  it('should handle multiple users checking in to same venue', async () => {
    // Create multiple users and one venue
    const [user1] = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashedpassword1',
        name: 'User One'
      })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashedpassword2',
        name: 'User Two'
      })
      .returning()
      .execute();

    const [venue] = await db.insert(venuesTable)
      .values({
        name: 'Popular Venue',
        address: '789 Main St',
        category: 'bar',
        created_by_user_id: user1.id
      })
      .returning()
      .execute();

    // Create check-ins from different users
    await db.insert(checkinsTable)
      .values({
        user_id: user1.id,
        venue_id: venue.id
      })
      .execute();

    await db.insert(checkinsTable)
      .values({
        user_id: user2.id,
        venue_id: venue.id
      })
      .execute();

    await db.insert(checkinsTable)
      .values({
        user_id: user1.id,
        venue_id: venue.id
      })
      .execute();

    const result = await getVenueCheckins(venue.id);

    expect(result).toHaveLength(3);
    
    // Verify all check-ins are for the correct venue
    result.forEach(checkin => {
      expect(checkin.venue_id).toEqual(venue.id);
    });

    // Verify we have check-ins from both users
    const userIds = result.map(checkin => checkin.user_id);
    expect(userIds).toContain(user1.id);
    expect(userIds).toContain(user2.id);
  });

  it('should return empty array for non-existent venue', async () => {
    const result = await getVenueCheckins(99999);

    expect(result).toEqual([]);
  });
});