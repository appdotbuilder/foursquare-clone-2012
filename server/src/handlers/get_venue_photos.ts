import { db } from '../db';
import { photosTable } from '../db/schema';
import { type Photo } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getVenuePhotos(venueId: number): Promise<Photo[]> {
  try {
    // Query photos for the specific venue, ordered by most recent first
    const results = await db.select()
      .from(photosTable)
      .where(eq(photosTable.venue_id, venueId))
      .orderBy(desc(photosTable.created_at))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch venue photos:', error);
    throw error;
  }
}