import { db } from '../db';
import { tipsTable } from '../db/schema';
import { type Tip } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getVenueTips(venueId: number): Promise<Tip[]> {
  try {
    const tips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.venue_id, venueId))
      .orderBy(desc(tipsTable.created_at))
      .execute();

    return tips;
  } catch (error) {
    console.error('Failed to fetch venue tips:', error);
    throw error;
  }
}