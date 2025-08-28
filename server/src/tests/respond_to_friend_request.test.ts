import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, friendRequestsTable } from '../db/schema';
import { type RespondToFriendRequestInput } from '../schema';
import { respondToFriendRequest } from '../handlers/respond_to_friend_request';
import { eq, and } from 'drizzle-orm';

describe('respondToFriendRequest', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should accept a pending friend request', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;

    // Create a pending friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'pending'
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'accepted'
    };

    const result = await respondToFriendRequest(addresseeId, input);

    expect(result.id).toEqual(requestId);
    expect(result.requester_id).toEqual(requesterId);
    expect(result.addressee_id).toEqual(addresseeId);
    expect(result.status).toEqual('accepted');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should decline a pending friend request', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;

    // Create a pending friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'pending'
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'declined'
    };

    const result = await respondToFriendRequest(addresseeId, input);

    expect(result.status).toEqual('declined');
  });

  it('should update the friend request in the database', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;

    // Create a pending friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'pending'
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'accepted'
    };

    await respondToFriendRequest(addresseeId, input);

    // Verify the database was updated
    const updatedRequests = await db.select()
      .from(friendRequestsTable)
      .where(eq(friendRequestsTable.id, requestId))
      .execute();

    expect(updatedRequests).toHaveLength(1);
    expect(updatedRequests[0].status).toEqual('accepted');
    expect(updatedRequests[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when friend request does not exist', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({ email: 'user@test.com', password_hash: 'hash', name: 'User' })
      .returning()
      .execute();

    const userId = users[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: 999, // Non-existent request ID
      status: 'accepted'
    };

    await expect(respondToFriendRequest(userId, input)).rejects.toThrow(/not found/i);
  });

  it('should throw error when user is not the addressee', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' },
        { email: 'other@test.com', password_hash: 'hash3', name: 'Other' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;
    const otherId = users[2].id;

    // Create a pending friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'pending'
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'accepted'
    };

    // Try to respond as a different user (not the addressee)
    await expect(respondToFriendRequest(otherId, input)).rejects.toThrow(/not found/i);
  });

  it('should throw error when friend request is already processed', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;

    // Create an already accepted friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'accepted' // Already processed
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'declined'
    };

    // Should not be able to change an already processed request
    await expect(respondToFriendRequest(addresseeId, input)).rejects.toThrow(/not found.*pending/i);
  });

  it('should handle requester trying to respond to their own request', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'requester@test.com', password_hash: 'hash1', name: 'Requester' },
        { email: 'addressee@test.com', password_hash: 'hash2', name: 'Addressee' }
      ])
      .returning()
      .execute();

    const requesterId = users[0].id;
    const addresseeId = users[1].id;

    // Create a pending friend request
    const friendRequests = await db.insert(friendRequestsTable)
      .values({
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: 'pending'
      })
      .returning()
      .execute();

    const requestId = friendRequests[0].id;

    const input: RespondToFriendRequestInput = {
      request_id: requestId,
      status: 'accepted'
    };

    // Requester trying to accept their own request should fail
    await expect(respondToFriendRequest(requesterId, input)).rejects.toThrow(/not found/i);
  });
});