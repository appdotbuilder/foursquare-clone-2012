import { db } from '../db';
import { activityFeedTable, friendRequestsTable } from '../db/schema';
import { type GetActivityFeedInput, type ActivityFeedItem } from '../schema';
import { eq, or, and, desc, inArray } from 'drizzle-orm';

export async function getActivityFeed(userId: number, input: GetActivityFeedInput): Promise<ActivityFeedItem[]> {
  try {
    // First, get all accepted friends (both directions of friendship)
    const friendRequests = await db.select()
      .from(friendRequestsTable)
      .where(
        and(
          or(
            eq(friendRequestsTable.requester_id, userId),
            eq(friendRequestsTable.addressee_id, userId)
          ),
          eq(friendRequestsTable.status, 'accepted')
        )
      )
      .execute();

    // Extract friend user IDs
    const friendIds = friendRequests.map(request => 
      request.requester_id === userId ? request.addressee_id : request.requester_id
    );

    // If no friends, return empty array
    if (friendIds.length === 0) {
      return [];
    }

    // Build query for activity feed
    let query = db.select()
      .from(activityFeedTable)
      .where(inArray(activityFeedTable.user_id, friendIds))
      .orderBy(desc(activityFeedTable.created_at));

    // Apply limit if provided, otherwise execute without limit
    const results = input.limit !== undefined 
      ? await query.limit(input.limit).execute()
      : await query.execute();

    return results;
  } catch (error) {
    console.error('Activity feed retrieval failed:', error);
    throw error;
  }
}