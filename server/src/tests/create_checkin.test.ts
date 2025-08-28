import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, checkinsTable, activityFeedTable } from '../db/schema';
import { type CreateCheckinInput } from '../schema';
import { createCheckin } from '../handlers/create_checkin';
import { eq } from 'drizzle-orm';

describe('createCheckin', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testVenueId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        name: 'Test User'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: testUserId
      })
      .returning()
      .execute();
    testVenueId = venueResult[0].id;
  });

  const testInput: CreateCheckinInput = {
    venue_id: 0 // Will be set to testVenueId in tests
  };

  it('should create a checkin successfully', async () => {
    const input = { ...testInput, venue_id: testVenueId };
    const result = await createCheckin(testUserId, input);

    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(testUserId);
    expect(result.venue_id).toEqual(testVenueId);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save checkin to database', async () => {
    const input = { ...testInput, venue_id: testVenueId };
    const result = await createCheckin(testUserId, input);

    const checkins = await db.select()
      .from(checkinsTable)
      .where(eq(checkinsTable.id, result.id))
      .execute();

    expect(checkins).toHaveLength(1);
    expect(checkins[0].user_id).toEqual(testUserId);
    expect(checkins[0].venue_id).toEqual(testVenueId);
    expect(checkins[0].created_at).toBeInstanceOf(Date);
  });

  it('should add entry to activity feed', async () => {
    const input = { ...testInput, venue_id: testVenueId };
    const result = await createCheckin(testUserId, input);

    const activities = await db.select()
      .from(activityFeedTable)
      .where(eq(activityFeedTable.activity_id, result.id))
      .execute();

    expect(activities).toHaveLength(1);
    expect(activities[0].user_id).toEqual(testUserId);
    expect(activities[0].venue_id).toEqual(testVenueId);
    expect(activities[0].activity_type).toEqual('checkin');
    expect(activities[0].activity_id).toEqual(result.id);
    expect(activities[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent venue', async () => {
    const input = { ...testInput, venue_id: 99999 };
    
    await expect(createCheckin(testUserId, input))
      .rejects
      .toThrow(/venue with id 99999 not found/i);
  });

  it('should create multiple checkins for same user', async () => {
    // Create second venue
    const venue2Result = await db.insert(venuesTable)
      .values({
        name: 'Second Venue',
        address: '456 Test Ave',
        category: 'coffee_shop',
        created_by_user_id: testUserId
      })
      .returning()
      .execute();
    const secondVenueId = venue2Result[0].id;

    // Create checkins at both venues
    const input1 = { ...testInput, venue_id: testVenueId };
    const input2 = { ...testInput, venue_id: secondVenueId };

    const checkin1 = await createCheckin(testUserId, input1);
    const checkin2 = await createCheckin(testUserId, input2);

    expect(checkin1.id).not.toEqual(checkin2.id);
    expect(checkin1.venue_id).toEqual(testVenueId);
    expect(checkin2.venue_id).toEqual(secondVenueId);

    // Verify both are saved in database
    const allCheckins = await db.select()
      .from(checkinsTable)
      .where(eq(checkinsTable.user_id, testUserId))
      .execute();

    expect(allCheckins).toHaveLength(2);

    // Verify both activities are in feed
    const allActivities = await db.select()
      .from(activityFeedTable)
      .where(eq(activityFeedTable.user_id, testUserId))
      .execute();

    expect(allActivities).toHaveLength(2);
    expect(allActivities.every(a => a.activity_type === 'checkin')).toBe(true);
  });
});