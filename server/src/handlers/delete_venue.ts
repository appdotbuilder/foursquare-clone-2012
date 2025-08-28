import { db } from '../db';
import { venuesTable } from '../db/schema';
import { eq, and } from 'drizzle-orm';

export async function deleteVenue(userId: number, venueId: number): Promise<boolean> {
  try {
    // Delete the venue, but only if it was created by the specified user
    // This ensures only the creator can delete the venue
    const result = await db.delete(venuesTable)
      .where(
        and(
          eq(venuesTable.id, venueId),
          eq(venuesTable.created_by_user_id, userId)
        )
      )
      .execute();

    // Check if any rows were affected (deleted)
    return result.rowCount !== null && result.rowCount > 0;
  } catch (error) {
    console.error('Venue deletion failed:', error);
    throw error;
  }
}