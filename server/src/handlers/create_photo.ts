import { db } from '../db';
import { photosTable, activityFeedTable, usersTable, venuesTable } from '../db/schema';
import { type CreatePhotoInput, type Photo } from '../schema';
import { eq } from 'drizzle-orm';

export async function createPhoto(userId: number, input: CreatePhotoInput): Promise<Photo> {
  try {
    // Verify user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    // Verify venue exists
    const venue = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, input.venue_id))
      .execute();

    if (venue.length === 0) {
      throw new Error('Venue not found');
    }

    // Insert photo record
    const photoResult = await db.insert(photosTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id,
        image_url: input.image_url
      })
      .returning()
      .execute();

    const photo = photoResult[0];

    // Add to activity feed
    await db.insert(activityFeedTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id,
        activity_type: 'photo',
        activity_id: photo.id
      })
      .execute();

    return photo;
  } catch (error) {
    console.error('Photo creation failed:', error);
    throw error;
  }
}