import { db } from '../db';
import { checkinsTable } from '../db/schema';
import { type Checkin } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getVenueCheckins(venueId: number): Promise<Checkin[]> {
  try {
    // Fetch all check-ins for the venue, ordered by most recent first
    const results = await db.select()
      .from(checkinsTable)
      .where(eq(checkinsTable.venue_id, venueId))
      .orderBy(desc(checkinsTable.created_at))
      .execute();

    return results;
  } catch (error) {
    console.error('Get venue check-ins failed:', error);
    throw error;
  }
}