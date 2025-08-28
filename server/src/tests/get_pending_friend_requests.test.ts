import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, friendRequestsTable } from '../db/schema';
import { getPendingFriendRequests } from '../handlers/get_pending_friend_requests';

describe('getPendingFriendRequests', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return pending friend requests for the specified user', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          password_hash: 'hash1',
          name: 'User One'
        },
        {
          email: 'user2@example.com',
          password_hash: 'hash2',
          name: 'User Two'
        },
        {
          email: 'user3@example.com',
          password_hash: 'hash3',
          name: 'User Three'
        }
      ])
      .returning()
      .execute();

    const [user1, user2, user3] = users;

    // Create friend requests with different statuses
    const friendRequests = await db.insert(friendRequestsTable)
      .values([
        {
          requester_id: user2.id,
          addressee_id: user1.id,
          status: 'pending'
        },
        {
          requester_id: user3.id,
          addressee_id: user1.id,
          status: 'pending'
        },
        {
          requester_id: user1.id,
          addressee_id: user2.id,
          status: 'accepted'
        },
        {
          requester_id: user1.id,
          addressee_id: user3.id,
          status: 'declined'
        }
      ])
      .returning()
      .execute();

    // Get pending friend requests for user1
    const result = await getPendingFriendRequests(user1.id);

    // Should return 2 pending requests where user1 is the addressee
    expect(result).toHaveLength(2);
    
    // Check that all returned requests are pending and for the correct user
    result.forEach(request => {
      expect(request.addressee_id).toBe(user1.id);
      expect(request.status).toBe('pending');
      expect(request.id).toBeDefined();
      expect(request.created_at).toBeInstanceOf(Date);
      expect(request.updated_at).toBeInstanceOf(Date);
    });

    // Check specific requesters
    const requesterIds = result.map(req => req.requester_id).sort();
    expect(requesterIds).toEqual([user2.id, user3.id].sort());
  });

  it('should return empty array when user has no pending friend requests', async () => {
    // Create a user
    const user = await db.insert(usersTable)
      .values({
        email: 'user@example.com',
        password_hash: 'hash',
        name: 'User'
      })
      .returning()
      .execute();

    // Get pending friend requests for user with no requests
    const result = await getPendingFriendRequests(user[0].id);

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  it('should not return accepted or declined friend requests', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          password_hash: 'hash1',
          name: 'User One'
        },
        {
          email: 'user2@example.com',
          password_hash: 'hash2',
          name: 'User Two'
        }
      ])
      .returning()
      .execute();

    const [user1, user2] = users;

    // Create only accepted and declined requests
    await db.insert(friendRequestsTable)
      .values([
        {
          requester_id: user2.id,
          addressee_id: user1.id,
          status: 'accepted'
        },
        {
          requester_id: user2.id,
          addressee_id: user1.id,
          status: 'declined'
        }
      ])
      .execute();

    // Get pending friend requests for user1
    const result = await getPendingFriendRequests(user1.id);

    expect(result).toHaveLength(0);
  });

  it('should not return requests where user is the requester', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          password_hash: 'hash1',
          name: 'User One'
        },
        {
          email: 'user2@example.com',
          password_hash: 'hash2',
          name: 'User Two'
        }
      ])
      .returning()
      .execute();

    const [user1, user2] = users;

    // Create a request where user1 is the requester, not addressee
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1.id,
        addressee_id: user2.id,
        status: 'pending'
      })
      .execute();

    // Get pending friend requests for user1 (who is the requester, not addressee)
    const result = await getPendingFriendRequests(user1.id);

    expect(result).toHaveLength(0);
  });

  it('should handle non-existent user gracefully', async () => {
    // Try to get pending requests for a user that doesn't exist
    const result = await getPendingFriendRequests(99999);

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });
});