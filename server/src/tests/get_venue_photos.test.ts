import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, photosTable } from '../db/schema';
import { getVenuePhotos } from '../handlers/get_venue_photos';

describe('getVenuePhotos', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when venue has no photos', async () => {
    // Create user and venue but no photos
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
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

    const result = await getVenuePhotos(venue.id);

    expect(result).toEqual([]);
  });

  it('should return photos for a specific venue', async () => {
    // Create user and venue
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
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

    // Create photo for the venue
    const [photo] = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo1.jpg'
      })
      .returning()
      .execute();

    const result = await getVenuePhotos(venue.id);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(photo.id);
    expect(result[0].user_id).toBe(user.id);
    expect(result[0].venue_id).toBe(venue.id);
    expect(result[0].image_url).toBe('https://example.com/photo1.jpg');
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should return photos ordered by most recent first', async () => {
    // Create user and venue
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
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

    // Create multiple photos with slight delays to ensure different timestamps
    const photo1 = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo1.jpg'
      })
      .returning()
      .execute();

    // Add small delay
    await new Promise(resolve => setTimeout(resolve, 10));

    const photo2 = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo2.jpg'
      })
      .returning()
      .execute();

    // Add small delay
    await new Promise(resolve => setTimeout(resolve, 10));

    const photo3 = await db.insert(photosTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        image_url: 'https://example.com/photo3.jpg'
      })
      .returning()
      .execute();

    const result = await getVenuePhotos(venue.id);

    expect(result).toHaveLength(3);
    // Most recent first (photo3, photo2, photo1)
    expect(result[0].image_url).toBe('https://example.com/photo3.jpg');
    expect(result[1].image_url).toBe('https://example.com/photo2.jpg');
    expect(result[2].image_url).toBe('https://example.com/photo1.jpg');

    // Verify timestamps are in descending order
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);
  });

  it('should only return photos for the specified venue', async () => {
    // Create user and two venues
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hash123',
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

    // Create photos for both venues
    await db.insert(photosTable)
      .values([
        {
          user_id: user.id,
          venue_id: venue1.id,
          image_url: 'https://example.com/venue1-photo1.jpg'
        },
        {
          user_id: user.id,
          venue_id: venue1.id,
          image_url: 'https://example.com/venue1-photo2.jpg'
        },
        {
          user_id: user.id,
          venue_id: venue2.id,
          image_url: 'https://example.com/venue2-photo1.jpg'
        }
      ])
      .execute();

    const venue1Photos = await getVenuePhotos(venue1.id);
    const venue2Photos = await getVenuePhotos(venue2.id);

    expect(venue1Photos).toHaveLength(2);
    expect(venue2Photos).toHaveLength(1);

    // Verify venue1 photos belong to venue1
    venue1Photos.forEach(photo => {
      expect(photo.venue_id).toBe(venue1.id);
      expect(photo.image_url).toMatch(/venue1/);
    });

    // Verify venue2 photo belongs to venue2
    expect(venue2Photos[0].venue_id).toBe(venue2.id);
    expect(venue2Photos[0].image_url).toMatch(/venue2/);
  });

  it('should handle non-existent venue gracefully', async () => {
    const result = await getVenuePhotos(99999);
    expect(result).toEqual([]);
  });
});