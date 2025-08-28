import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, tipsTable, activityFeedTable } from '../db/schema';
import { type CreateTipInput } from '../schema';
import { createTip } from '../handlers/create_tip';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashedpassword123',
  name: 'Test User'
};

const testVenue = {
  name: 'Test Venue',
  address: '123 Test St',
  category: 'restaurant' as const,
  created_by_user_id: 1 // Will be set to actual user ID
};

const testInput: CreateTipInput = {
  venue_id: 1, // Will be set to actual venue ID
  content: 'Great food and service!'
};

describe('createTip', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a tip successfully', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create prerequisite venue
    const venueResult = await db.insert(venuesTable)
      .values({
        ...testVenue,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Create tip
    const result = await createTip(userId, {
      ...testInput,
      venue_id: venueId
    });

    // Verify tip properties
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(userId);
    expect(result.venue_id).toEqual(venueId);
    expect(result.content).toEqual('Great food and service!');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save tip to database', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create prerequisite venue
    const venueResult = await db.insert(venuesTable)
      .values({
        ...testVenue,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Create tip
    const result = await createTip(userId, {
      ...testInput,
      venue_id: venueId
    });

    // Verify tip was saved to database
    const tips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.id, result.id))
      .execute();

    expect(tips).toHaveLength(1);
    expect(tips[0].user_id).toEqual(userId);
    expect(tips[0].venue_id).toEqual(venueId);
    expect(tips[0].content).toEqual('Great food and service!');
    expect(tips[0].created_at).toBeInstanceOf(Date);
    expect(tips[0].updated_at).toBeInstanceOf(Date);
  });

  it('should add entry to activity feed', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create prerequisite venue
    const venueResult = await db.insert(venuesTable)
      .values({
        ...testVenue,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Create tip
    const result = await createTip(userId, {
      ...testInput,
      venue_id: venueId
    });

    // Verify activity feed entry was created
    const activities = await db.select()
      .from(activityFeedTable)
      .where(eq(activityFeedTable.activity_id, result.id))
      .execute();

    expect(activities).toHaveLength(1);
    expect(activities[0].user_id).toEqual(userId);
    expect(activities[0].venue_id).toEqual(venueId);
    expect(activities[0].activity_type).toEqual('tip');
    expect(activities[0].activity_id).toEqual(result.id);
    expect(activities[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    // Create prerequisite venue (but no user)
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const venueResult = await db.insert(venuesTable)
      .values({
        ...testVenue,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Try to create tip with non-existent user
    await expect(createTip(999999, {
      ...testInput,
      venue_id: venueId
    })).rejects.toThrow(/user not found/i);
  });

  it('should throw error when venue does not exist', async () => {
    // Create prerequisite user (but no venue)
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Try to create tip with non-existent venue
    await expect(createTip(userId, {
      ...testInput,
      venue_id: 999999
    })).rejects.toThrow(/venue not found/i);
  });

  it('should handle different content lengths', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create prerequisite venue
    const venueResult = await db.insert(venuesTable)
      .values({
        ...testVenue,
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venueResult[0].id;

    // Test with longer content
    const longContent = 'This is a much longer tip that provides detailed information about the venue, including specific recommendations about menu items, best times to visit, and overall atmosphere.';
    
    const result = await createTip(userId, {
      venue_id: venueId,
      content: longContent
    });

    expect(result.content).toEqual(longContent);

    // Verify it was saved correctly
    const tips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.id, result.id))
      .execute();

    expect(tips[0].content).toEqual(longContent);
  });
});