import { db } from '../db';
import { tipsTable, activityFeedTable, venuesTable, usersTable } from '../db/schema';
import { type CreateTipInput, type Tip } from '../schema';
import { eq } from 'drizzle-orm';

export async function createTip(userId: number, input: CreateTipInput): Promise<Tip> {
  try {
    // Verify that the user exists
    const userExists = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (userExists.length === 0) {
      throw new Error('User not found');
    }

    // Verify that the venue exists
    const venueExists = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, input.venue_id))
      .execute();

    if (venueExists.length === 0) {
      throw new Error('Venue not found');
    }

    // Insert the tip
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id,
        content: input.content
      })
      .returning()
      .execute();

    const tip = tipResult[0];

    // Add to activity feed
    await db.insert(activityFeedTable)
      .values({
        user_id: userId,
        venue_id: input.venue_id,
        activity_type: 'tip',
        activity_id: tip.id
      })
      .execute();

    return tip;
  } catch (error) {
    console.error('Tip creation failed:', error);
    throw error;
  }
}