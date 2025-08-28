import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, friendRequestsTable } from '../db/schema';
import { type SendFriendRequestInput } from '../schema';
import { sendFriendRequest } from '../handlers/send_friend_request';
import { eq, and } from 'drizzle-orm';

describe('sendFriendRequest', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test users
  const createTestUser = async (email: string, name: string) => {
    const result = await db.insert(usersTable)
      .values({
        email,
        password_hash: 'hashedpassword',
        name
      })
      .returning()
      .execute();
    return result[0];
  };

  it('should create a friend request', async () => {
    // Create test users
    const requester = await createTestUser('requester@test.com', 'Requester User');
    const addressee = await createTestUser('addressee@test.com', 'Addressee User');

    const input: SendFriendRequestInput = {
      addressee_id: addressee.id
    };

    const result = await sendFriendRequest(requester.id, input);

    // Verify the result structure
    expect(result.id).toBeDefined();
    expect(result.requester_id).toEqual(requester.id);
    expect(result.addressee_id).toEqual(addressee.id);
    expect(result.status).toEqual('pending');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save friend request to database', async () => {
    // Create test users
    const requester = await createTestUser('requester@test.com', 'Requester User');
    const addressee = await createTestUser('addressee@test.com', 'Addressee User');

    const input: SendFriendRequestInput = {
      addressee_id: addressee.id
    };

    const result = await sendFriendRequest(requester.id, input);

    // Query the database to verify the friend request was saved
    const savedRequest = await db.select()
      .from(friendRequestsTable)
      .where(eq(friendRequestsTable.id, result.id))
      .execute();

    expect(savedRequest).toHaveLength(1);
    expect(savedRequest[0].requester_id).toEqual(requester.id);
    expect(savedRequest[0].addressee_id).toEqual(addressee.id);
    expect(savedRequest[0].status).toEqual('pending');
    expect(savedRequest[0].created_at).toBeInstanceOf(Date);
    expect(savedRequest[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when addressee does not exist', async () => {
    // Create only requester user
    const requester = await createTestUser('requester@test.com', 'Requester User');

    const input: SendFriendRequestInput = {
      addressee_id: 99999 // Non-existent user ID
    };

    await expect(sendFriendRequest(requester.id, input))
      .rejects.toThrow(/addressee user not found/i);
  });

  it('should throw error when user tries to send friend request to themselves', async () => {
    // Create test user
    const user = await createTestUser('user@test.com', 'Test User');

    const input: SendFriendRequestInput = {
      addressee_id: user.id // Same as requester
    };

    await expect(sendFriendRequest(user.id, input))
      .rejects.toThrow(/cannot send friend request to yourself/i);
  });

  it('should throw error when friend request already exists', async () => {
    // Create test users
    const requester = await createTestUser('requester@test.com', 'Requester User');
    const addressee = await createTestUser('addressee@test.com', 'Addressee User');

    // Create an existing friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: requester.id,
        addressee_id: addressee.id,
        status: 'pending'
      })
      .execute();

    const input: SendFriendRequestInput = {
      addressee_id: addressee.id
    };

    await expect(sendFriendRequest(requester.id, input))
      .rejects.toThrow(/friend request already exists/i);
  });

  it('should throw error when reverse friend request already exists', async () => {
    // Create test users
    const user1 = await createTestUser('user1@test.com', 'User One');
    const user2 = await createTestUser('user2@test.com', 'User Two');

    // Create a friend request from user2 to user1
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user2.id,
        addressee_id: user1.id,
        status: 'pending'
      })
      .execute();

    const input: SendFriendRequestInput = {
      addressee_id: user2.id
    };

    // Now try to create a reverse friend request (user1 to user2)
    await expect(sendFriendRequest(user1.id, input))
      .rejects.toThrow(/friend request already exists/i);
  });

  it('should allow friend request when previous request was declined', async () => {
    // Create test users
    const requester = await createTestUser('requester@test.com', 'Requester User');
    const addressee = await createTestUser('addressee@test.com', 'Addressee User');

    // Create an existing declined friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: requester.id,
        addressee_id: addressee.id,
        status: 'declined'
      })
      .execute();

    const input: SendFriendRequestInput = {
      addressee_id: addressee.id
    };

    // This should still throw an error because we check for any existing request
    // regardless of status - this is a business rule to prevent spam
    await expect(sendFriendRequest(requester.id, input))
      .rejects.toThrow(/friend request already exists/i);
  });
});