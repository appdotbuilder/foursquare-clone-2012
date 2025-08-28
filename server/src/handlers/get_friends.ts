import { db } from '../db';
import { usersTable, friendRequestsTable } from '../db/schema';
import { type User } from '../schema';
import { eq, or, and } from 'drizzle-orm';

export const getFriends = async (userId: number): Promise<User[]> => {
  try {
    // Query for accepted friend requests where the user is either requester or addressee
    // We need to join with users table twice to get friend details
    const friendships = await db.select({
      // Select from users table (the friend's data)
      id: usersTable.id,
      email: usersTable.email,
      password_hash: usersTable.password_hash,
      name: usersTable.name,
      avatar_url: usersTable.avatar_url,
      created_at: usersTable.created_at,
      updated_at: usersTable.updated_at
    })
    .from(friendRequestsTable)
    .innerJoin(usersTable, 
      // Join with users table where user is the friend (not the current user)
      or(
        // If current user is requester, join with addressee
        and(
          eq(friendRequestsTable.requester_id, userId),
          eq(usersTable.id, friendRequestsTable.addressee_id)
        ),
        // If current user is addressee, join with requester  
        and(
          eq(friendRequestsTable.addressee_id, userId),
          eq(usersTable.id, friendRequestsTable.requester_id)
        )
      )
    )
    .where(eq(friendRequestsTable.status, 'accepted'))
    .execute();

    return friendships;
  } catch (error) {
    console.error('Get friends failed:', error);
    throw error;
  }
};