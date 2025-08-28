import { db } from '../db';
import { tipsTable } from '../db/schema';
import { type UpdateTipInput, type Tip } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function updateTip(userId: number, input: UpdateTipInput): Promise<Tip> {
  try {
    // First, verify the tip exists and belongs to the user
    const existingTip = await db.select()
      .from(tipsTable)
      .where(and(
        eq(tipsTable.id, input.id),
        eq(tipsTable.user_id, userId)
      ))
      .limit(1)
      .execute();

    if (existingTip.length === 0) {
      throw new Error('Tip not found or access denied');
    }

    // Update the tip content and updated_at timestamp
    const result = await db.update(tipsTable)
      .set({
        content: input.content,
        updated_at: new Date()
      })
      .where(and(
        eq(tipsTable.id, input.id),
        eq(tipsTable.user_id, userId)
      ))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Failed to update tip');
    }

    return result[0];
  } catch (error) {
    console.error('Tip update failed:', error);
    throw error;
  }
}