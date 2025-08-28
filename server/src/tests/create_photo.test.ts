import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { photosTable, activityFeedTable, usersTable, venuesTable } from '../db/schema';
import { type CreatePhotoInput } from '../schema';
import { createPhoto } from '../handlers/create_photo';
import { eq, and } from 'drizzle-orm';

// Test input
const testInput: CreatePhotoInput = {
  venue_id: 1,
  image_url: 'https://example.com/photo.jpg'
};

describe('createPhoto', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let userId: number;
  let venueId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'testuser@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    userId = userResult[0].id;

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
    
    venueId = venueResult[0].id;
  });

  it('should create a photo', async () => {
    const input = { ...testInput, venue_id: venueId };
    const result = await createPhoto(userId, input);

    // Basic field validation
    expect(result.user_id).toEqual(userId);
    expect(result.venue_id).toEqual(venueId);
    expect(result.image_url).toEqual('https://example.com/photo.jpg');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save photo to database', async () => {
    const input = { ...testInput, venue_id: venueId };
    const result = await createPhoto(userId, input);

    // Query photo from database
    const photos = await db.select()
      .from(photosTable)
      .where(eq(photosTable.id, result.id))
      .execute();

    expect(photos).toHaveLength(1);
    expect(photos[0].user_id).toEqual(userId);
    expect(photos[0].venue_id).toEqual(venueId);
    expect(photos[0].image_url).toEqual('https://example.com/photo.jpg');
    expect(photos[0].created_at).toBeInstanceOf(Date);
  });

  it('should create activity feed entry', async () => {
    const input = { ...testInput, venue_id: venueId };
    const result = await createPhoto(userId, input);

    // Query activity feed
    const activities = await db.select()
      .from(activityFeedTable)
      .where(and(
        eq(activityFeedTable.activity_type, 'photo'),
        eq(activityFeedTable.activity_id, result.id)
      ))
      .execute();

    expect(activities).toHaveLength(1);
    expect(activities[0].user_id).toEqual(userId);
    expect(activities[0].venue_id).toEqual(venueId);
    expect(activities[0].activity_type).toEqual('photo');
    expect(activities[0].activity_id).toEqual(result.id);
    expect(activities[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent user', async () => {
    const input = { ...testInput, venue_id: venueId };
    const nonExistentUserId = 99999;

    await expect(createPhoto(nonExistentUserId, input))
      .rejects.toThrow(/user not found/i);
  });

  it('should throw error for non-existent venue', async () => {
    const input = { ...testInput, venue_id: 99999 };

    await expect(createPhoto(userId, input))
      .rejects.toThrow(/venue not found/i);
  });

  it('should handle multiple photos for same user and venue', async () => {
    const input1 = { ...testInput, venue_id: venueId, image_url: 'https://example.com/photo1.jpg' };
    const input2 = { ...testInput, venue_id: venueId, image_url: 'https://example.com/photo2.jpg' };

    const result1 = await createPhoto(userId, input1);
    const result2 = await createPhoto(userId, input2);

    // Verify both photos exist
    expect(result1.id).not.toEqual(result2.id);
    expect(result1.image_url).toEqual('https://example.com/photo1.jpg');
    expect(result2.image_url).toEqual('https://example.com/photo2.jpg');

    // Verify both have activity feed entries
    const activities = await db.select()
      .from(activityFeedTable)
      .where(and(
        eq(activityFeedTable.user_id, userId),
        eq(activityFeedTable.activity_type, 'photo')
      ))
      .execute();

    expect(activities).toHaveLength(2);
  });

  it('should handle different image URL formats', async () => {
    const testUrls = [
      'https://example.com/photo.jpg',
      'https://cdn.example.com/images/photo.png',
      'https://storage.example.com/uploads/photo.gif'
    ];

    for (const imageUrl of testUrls) {
      const input = { ...testInput, venue_id: venueId, image_url: imageUrl };
      const result = await createPhoto(userId, input);
      
      expect(result.image_url).toEqual(imageUrl);
    }
  });
});