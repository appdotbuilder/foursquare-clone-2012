import { db } from '../db';
import { photosTable } from '../db/schema';
import { eq, and } from 'drizzle-orm';

export async function deletePhoto(userId: number, photoId: number): Promise<boolean> {
  try {
    // Delete the photo only if it belongs to the requesting user
    const result = await db
      .delete(photosTable)
      .where(
        and(
          eq(photosTable.id, photoId),
          eq(photosTable.user_id, userId)
        )
      )
      .returning()
      .execute();

    // Return true if a photo was actually deleted, false otherwise
    return result.length > 0;
  } catch (error) {
    console.error('Photo deletion failed:', error);
    throw error;
  }
}