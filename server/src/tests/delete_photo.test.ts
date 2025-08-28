import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, photosTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { deletePhoto } from '../handlers/delete_photo';

// Test data
const testUser = {
  email: 'testuser@example.com',
  password_hash: 'hashed_password',
  name: 'Test User'
};

const anotherUser = {
  email: 'anotheruser@example.com',
  password_hash: 'hashed_password',
  name: 'Another User'
};

const testVenue = {
  name: 'Test Venue',
  address: '123 Test St',
  category: 'restaurant' as const,
  created_by_user_id: 1 // Will be updated with actual user ID
};

describe('deletePhoto', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a photo when user owns it', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({ ...testVenue, created_by_user_id: user.id })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create test photo
    const photoResult = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo.jpg'
      })
      .returning()
      .execute();
    const photo = photoResult[0];

    // Delete the photo
    const result = await deletePhoto(user.id, photo.id);

    // Should return true indicating successful deletion
    expect(result).toBe(true);

    // Verify photo is deleted from database
    const remainingPhotos = await db.select()
      .from(photosTable)
      .where(eq(photosTable.id, photo.id))
      .execute();

    expect(remainingPhotos).toHaveLength(0);
  });

  it('should return false when photo does not exist', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    // Try to delete non-existent photo
    const result = await deletePhoto(user.id, 999);

    // Should return false indicating no deletion occurred
    expect(result).toBe(false);
  });

  it('should return false when user does not own the photo', async () => {
    // Create test users
    const userResult = await db.insert(usersTable)
      .values([testUser, anotherUser])
      .returning()
      .execute();
    const [user1, user2] = userResult;

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({ ...testVenue, created_by_user_id: user1.id })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create photo owned by user1
    const photoResult = await db.insert(photosTable)
      .values({
        user_id: user1.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo.jpg'
      })
      .returning()
      .execute();
    const photo = photoResult[0];

    // Try to delete photo as user2
    const result = await deletePhoto(user2.id, photo.id);

    // Should return false indicating no deletion occurred
    expect(result).toBe(false);

    // Verify photo still exists in database
    const remainingPhotos = await db.select()
      .from(photosTable)
      .where(eq(photosTable.id, photo.id))
      .execute();

    expect(remainingPhotos).toHaveLength(1);
    expect(remainingPhotos[0].id).toBe(photo.id);
  });

  it('should only delete the specified photo when user has multiple photos', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({ ...testVenue, created_by_user_id: user.id })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create multiple photos
    const photoResults = await db.insert(photosTable)
      .values([
        {
          user_id: user.id,
          venue_id: venue.id,
          image_url: 'https://example.com/photo1.jpg'
        },
        {
          user_id: user.id,
          venue_id: venue.id,
          image_url: 'https://example.com/photo2.jpg'
        }
      ])
      .returning()
      .execute();
    const [photo1, photo2] = photoResults;

    // Delete only the first photo
    const result = await deletePhoto(user.id, photo1.id);

    // Should return true indicating successful deletion
    expect(result).toBe(true);

    // Verify only photo1 is deleted
    const remainingPhotos = await db.select()
      .from(photosTable)
      .where(eq(photosTable.user_id, user.id))
      .execute();

    expect(remainingPhotos).toHaveLength(1);
    expect(remainingPhotos[0].id).toBe(photo2.id);
  });

  it('should handle database constraints correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    // Create test venue
    const venueResult = await db.insert(venuesTable)
      .values({ ...testVenue, created_by_user_id: user.id })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create test photo
    const photoResult = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo.jpg'
      })
      .returning()
      .execute();
    const photo = photoResult[0];

    // Delete the photo successfully
    const result = await deletePhoto(user.id, photo.id);
    expect(result).toBe(true);

    // Try to delete the same photo again
    const secondResult = await deletePhoto(user.id, photo.id);
    expect(secondResult).toBe(false);
  });
});