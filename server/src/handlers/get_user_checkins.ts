import { db } from '../db';
import { checkinsTable } from '../db/schema';
import { type Checkin } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getUserCheckins(userId: number): Promise<Checkin[]> {
  try {
    const results = await db.select()
      .from(checkinsTable)
      .where(eq(checkinsTable.user_id, userId))
      .orderBy(desc(checkinsTable.created_at))
      .execute();

    return results;
  } catch (error) {
    console.error('Get user checkins failed:', error);
    throw error;
  }
}