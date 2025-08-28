import { db } from '../db';
import { friendRequestsTable, usersTable } from '../db/schema';
import { type SendFriendRequestInput, type FriendRequest } from '../schema';
import { eq, and, or } from 'drizzle-orm';

export async function sendFriendRequest(requesterId: number, input: SendFriendRequestInput): Promise<FriendRequest> {
  try {
    // Verify the addressee exists
    const addresseeExists = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.addressee_id))
      .execute();

    if (addresseeExists.length === 0) {
      throw new Error('Addressee user not found');
    }

    // Prevent users from sending friend requests to themselves
    if (requesterId === input.addressee_id) {
      throw new Error('Cannot send friend request to yourself');
    }

    // Check if a friend request already exists between these users
    const existingRequest = await db.select()
      .from(friendRequestsTable)
      .where(
        or(
          and(
            eq(friendRequestsTable.requester_id, requesterId),
            eq(friendRequestsTable.addressee_id, input.addressee_id)
          ),
          and(
            eq(friendRequestsTable.requester_id, input.addressee_id),
            eq(friendRequestsTable.addressee_id, requesterId)
          )
        )
      )
      .execute();

    if (existingRequest.length > 0) {
      throw new Error('Friend request already exists between these users');
    }

    // Create the friend request
    const result = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: input.addressee_id,
        status: 'pending'
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Friend request creation failed:', error);
    throw error;
  }
}