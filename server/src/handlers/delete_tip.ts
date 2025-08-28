import { db } from '../db';
import { tipsTable } from '../db/schema';
import { eq, and } from 'drizzle-orm';

export const deleteTip = async (userId: number, tipId: number): Promise<boolean> => {
  try {
    // Delete the tip ensuring only the author can delete their own tip
    const result = await db.delete(tipsTable)
      .where(
        and(
          eq(tipsTable.id, tipId),
          eq(tipsTable.user_id, userId)
        )
      )
      .returning()
      .execute();

    // Return true if a tip was actually deleted, false if none was found/deleted
    return result.length > 0;
  } catch (error) {
    console.error('Tip deletion failed:', error);
    throw error;
  }
};