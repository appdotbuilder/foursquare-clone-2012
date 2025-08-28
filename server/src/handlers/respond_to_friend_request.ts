import { db } from '../db';
import { friendRequestsTable } from '../db/schema';
import { type RespondToFriendRequestInput, type FriendRequest } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function respondToFriendRequest(userId: number, input: RespondToFriendRequestInput): Promise<FriendRequest> {
  try {
    // Update the friend request status where the current user is the addressee
    const result = await db.update(friendRequestsTable)
      .set({
        status: input.status,
        updated_at: new Date()
      })
      .where(
        and(
          eq(friendRequestsTable.id, input.request_id),
          eq(friendRequestsTable.addressee_id, userId),
          eq(friendRequestsTable.status, 'pending') // Only update pending requests
        )
      )
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Friend request not found or not pending');
    }

    return result[0];
  } catch (error) {
    console.error('Friend request response failed:', error);
    throw error;
  }
}