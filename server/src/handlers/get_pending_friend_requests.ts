import { db } from '../db';
import { friendRequestsTable } from '../db/schema';
import { type FriendRequest } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function getPendingFriendRequests(userId: number): Promise<FriendRequest[]> {
  try {
    // Query for pending friend requests where the user is the addressee
    const results = await db.select()
      .from(friendRequestsTable)
      .where(
        and(
          eq(friendRequestsTable.addressee_id, userId),
          eq(friendRequestsTable.status, 'pending')
        )
      )
      .execute();

    // Return the results directly as they match the FriendRequest type
    return results;
  } catch (error) {
    console.error('Failed to get pending friend requests:', error);
    throw error;
  }
}