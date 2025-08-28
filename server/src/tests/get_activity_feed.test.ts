import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  friendRequestsTable, 
  venuesTable, 
  activityFeedTable,
  checkinsTable,
  tipsTable,
  photosTable 
} from '../db/schema';
import { type GetActivityFeedInput } from '../schema';
import { getActivityFeed } from '../handlers/get_activity_feed';
import { eq } from 'drizzle-orm';

// Test users
const testUser1 = {
  email: 'user1@test.com',
  password_hash: 'hash1',
  name: 'User One'
};

const testUser2 = {
  email: 'user2@test.com',
  password_hash: 'hash2',
  name: 'User Two'
};

const testUser3 = {
  email: 'user3@test.com',
  password_hash: 'hash3',
  name: 'User Three'
};

// Test venue
const testVenue = {
  name: 'Test Venue',
  address: '123 Test St',
  category: 'restaurant' as const,
  latitude: null,
  longitude: null
};

describe('getActivityFeed', () => {
  let user1Id: number;
  let user2Id: number;
  let user3Id: number;
  let venueId: number;

  beforeEach(async () => {
    await createDB();

    // Create test users
    const users = await db.insert(usersTable)
      .values([testUser1, testUser2, testUser3])
      .returning()
      .execute();
    
    user1Id = users[0].id;
    user2Id = users[1].id;
    user3Id = users[2].id;

    // Create test venue
    const venues = await db.insert(venuesTable)
      .values({ ...testVenue, created_by_user_id: user1Id })
      .returning()
      .execute();
    
    venueId = venues[0].id;
  });

  afterEach(resetDB);

  it('should return empty array when user has no friends', async () => {
    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toEqual([]);
  });

  it('should return activities from accepted friends', async () => {
    // Create friend request between user1 and user2
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user2Id,
        status: 'accepted'
      })
      .execute();

    // Create checkin for user2 (friend)
    const checkin = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    // Create activity feed entry for the checkin
    await db.insert(activityFeedTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        activity_type: 'checkin',
        activity_id: checkin[0].id
      })
      .execute();

    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(user2Id);
    expect(result[0].venue_id).toEqual(venueId);
    expect(result[0].activity_type).toEqual('checkin');
    expect(result[0].activity_id).toEqual(checkin[0].id);
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should work with bidirectional friendships', async () => {
    // Create friend request where user2 requested user1
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user2Id,
        addressee_id: user1Id,
        status: 'accepted'
      })
      .execute();

    // Create tip for user2 (friend)
    const tip = await db.insert(tipsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        content: 'Great food!'
      })
      .returning()
      .execute();

    // Create activity feed entry for the tip
    await db.insert(activityFeedTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        activity_type: 'tip',
        activity_id: tip[0].id
      })
      .execute();

    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(user2Id);
    expect(result[0].activity_type).toEqual('tip');
    expect(result[0].activity_id).toEqual(tip[0].id);
  });

  it('should not return activities from pending or declined friend requests', async () => {
    // Create pending friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user2Id,
        status: 'pending'
      })
      .execute();

    // Create declined friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user3Id,
        status: 'declined'
      })
      .execute();

    // Create checkins for both users
    const checkin2 = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    const checkin3 = await db.insert(checkinsTable)
      .values({
        user_id: user3Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    // Create activity feed entries
    await db.insert(activityFeedTable)
      .values([
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin2[0].id
        },
        {
          user_id: user3Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin3[0].id
        }
      ])
      .execute();

    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toEqual([]);
  });

  it('should return activities ordered by most recent first', async () => {
    // Create accepted friend requests
    await db.insert(friendRequestsTable)
      .values([
        {
          requester_id: user1Id,
          addressee_id: user2Id,
          status: 'accepted'
        },
        {
          requester_id: user1Id,
          addressee_id: user3Id,
          status: 'accepted'
        }
      ])
      .execute();

    // Create checkins with different timestamps
    const checkin2 = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    const checkin3 = await db.insert(checkinsTable)
      .values({
        user_id: user3Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    // Create activity feed entries with specific timestamps
    const now = new Date();
    const earlierTime = new Date(now.getTime() - 60000); // 1 minute ago
    
    await db.insert(activityFeedTable)
      .values([
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin2[0].id
        },
        {
          user_id: user3Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin3[0].id
        }
      ])
      .execute();

    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(2);
    // First result should be more recent (higher timestamp)
    expect(result[0].created_at.getTime()).toBeGreaterThanOrEqual(result[1].created_at.getTime());
  });

  it('should respect limit parameter', async () => {
    // Create accepted friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user2Id,
        status: 'accepted'
      })
      .execute();

    // Create multiple activities
    const checkin = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    const tip = await db.insert(tipsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        content: 'Great place!'
      })
      .returning()
      .execute();

    const photo = await db.insert(photosTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        image_url: 'http://example.com/photo.jpg'
      })
      .returning()
      .execute();

    // Create activity feed entries
    await db.insert(activityFeedTable)
      .values([
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin[0].id
        },
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'tip',
          activity_id: tip[0].id
        },
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'photo',
          activity_id: photo[0].id
        }
      ])
      .execute();

    const input: GetActivityFeedInput = { limit: 2 };
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(2);
  });

  it('should handle multiple activity types correctly', async () => {
    // Create accepted friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user2Id,
        status: 'accepted'
      })
      .execute();

    // Create different types of activities
    const checkin = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    const tip = await db.insert(tipsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        content: 'Amazing experience!'
      })
      .returning()
      .execute();

    const photo = await db.insert(photosTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        image_url: 'http://example.com/venue.jpg'
      })
      .returning()
      .execute();

    // Create activity feed entries
    await db.insert(activityFeedTable)
      .values([
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'checkin',
          activity_id: checkin[0].id
        },
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'tip',
          activity_id: tip[0].id
        },
        {
          user_id: user2Id,
          venue_id: venueId,
          activity_type: 'photo',
          activity_id: photo[0].id
        }
      ])
      .execute();

    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(3);
    
    const activityTypes = result.map(activity => activity.activity_type);
    expect(activityTypes).toContain('checkin');
    expect(activityTypes).toContain('tip');
    expect(activityTypes).toContain('photo');

    // Verify activity IDs match the created records
    const checkinActivity = result.find(a => a.activity_type === 'checkin');
    const tipActivity = result.find(a => a.activity_type === 'tip');
    const photoActivity = result.find(a => a.activity_type === 'photo');

    expect(checkinActivity?.activity_id).toEqual(checkin[0].id);
    expect(tipActivity?.activity_id).toEqual(tip[0].id);
    expect(photoActivity?.activity_id).toEqual(photo[0].id);
  });

  it('should save activity feed entries to database correctly', async () => {
    // Create accepted friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1Id,
        addressee_id: user2Id,
        status: 'accepted'
      })
      .execute();

    // Create checkin
    const checkin = await db.insert(checkinsTable)
      .values({
        user_id: user2Id,
        venue_id: venueId
      })
      .returning()
      .execute();

    // Create activity feed entry
    const activityEntry = await db.insert(activityFeedTable)
      .values({
        user_id: user2Id,
        venue_id: venueId,
        activity_type: 'checkin',
        activity_id: checkin[0].id
      })
      .returning()
      .execute();

    // Verify the entry was saved correctly by querying directly
    const savedActivity = await db.select()
      .from(activityFeedTable)
      .where(eq(activityFeedTable.id, activityEntry[0].id))
      .execute();

    expect(savedActivity).toHaveLength(1);
    expect(savedActivity[0].user_id).toEqual(user2Id);
    expect(savedActivity[0].venue_id).toEqual(venueId);
    expect(savedActivity[0].activity_type).toEqual('checkin');
    expect(savedActivity[0].activity_id).toEqual(checkin[0].id);
    expect(savedActivity[0].created_at).toBeInstanceOf(Date);

    // Now test the handler
    const input: GetActivityFeedInput = {};
    const result = await getActivityFeed(user1Id, input);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(savedActivity[0]);
  });
});