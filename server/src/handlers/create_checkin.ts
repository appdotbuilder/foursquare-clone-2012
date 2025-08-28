import { db } from '../db';
import { checkinsTable, activityFeedTable, venuesTable } from '../db/schema';
import { type CreateCheckinInput, type Checkin } from '../schema';
import { eq } from 'drizzle-orm';

export async function createCheckin(userId: number, input: CreateCheckinInput): Promise<Checkin> {
  try {
    // Verify the venue exists
    const venue = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, input.venue_id))
      .execute();

    if (venue.length === 0) {
      throw new Error(`Venue with id ${input.venue_id} not found`);
    }

    // Insert checkin record
    const checkinResult = await db.insert(checkinsTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id
      })
      .returning()
      .execute();

    const checkin = checkinResult[0];

    // Add to activity feed
    await db.insert(activityFeedTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id,
        activity_type: 'checkin',
        activity_id: checkin.id
      })
      .execute();

    return checkin;
  } catch (error) {
    console.error('Checkin creation failed:', error);
    throw error;
  }
}