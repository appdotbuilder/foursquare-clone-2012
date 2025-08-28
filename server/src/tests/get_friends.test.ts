import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, friendRequestsTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { getFriends } from '../handlers/get_friends';
import { eq } from 'drizzle-orm';

// Test user inputs
const user1Input: CreateUserInput = {
  email: 'user1@test.com',
  password: 'password123',
  name: 'User One'
};

const user2Input: CreateUserInput = {
  email: 'user2@test.com',
  password: 'password123',
  name: 'User Two'
};

const user3Input: CreateUserInput = {
  email: 'user3@test.com',
  password: 'password123',
  name: 'User Three'
};

describe('getFriends', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no friends', async () => {
    // Create a user with no friends
    const [user] = await db.insert(usersTable)
      .values({
        email: user1Input.email,
        password_hash: user1Input.password,
        name: user1Input.name
      })
      .returning()
      .execute();

    const result = await getFriends(user.id);

    expect(result).toEqual([]);
  });

  it('should return friends when user is the requester', async () => {
    // Create two users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name
        }
      ])
      .returning()
      .execute();

    // Create accepted friend request where user1 is requester
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1.id,
        addressee_id: user2.id,
        status: 'accepted'
      })
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(user2.id);
    expect(result[0].name).toEqual('User Two');
    expect(result[0].email).toEqual('user2@test.com');
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should return friends when user is the addressee', async () => {
    // Create two users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name
        }
      ])
      .returning()
      .execute();

    // Create accepted friend request where user2 is requester
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user2.id,
        addressee_id: user1.id,
        status: 'accepted'
      })
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(user2.id);
    expect(result[0].name).toEqual('User Two');
    expect(result[0].email).toEqual('user2@test.com');
  });

  it('should return multiple friends', async () => {
    // Create three users
    const [user1, user2, user3] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name
        },
        {
          email: user3Input.email,
          password_hash: user3Input.password,
          name: user3Input.name
        }
      ])
      .returning()
      .execute();

    // Create accepted friend requests
    await db.insert(friendRequestsTable)
      .values([
        {
          requester_id: user1.id,
          addressee_id: user2.id,
          status: 'accepted'
        },
        {
          requester_id: user3.id,
          addressee_id: user1.id,
          status: 'accepted'
        }
      ])
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(2);
    
    // Sort by id to ensure consistent ordering
    const sortedResult = result.sort((a, b) => a.id - b.id);
    expect(sortedResult[0].name).toEqual('User Two');
    expect(sortedResult[1].name).toEqual('User Three');
  });

  it('should not return friends with pending status', async () => {
    // Create two users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name
        }
      ])
      .returning()
      .execute();

    // Create pending friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1.id,
        addressee_id: user2.id,
        status: 'pending'
      })
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(0);
  });

  it('should not return friends with declined status', async () => {
    // Create two users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name
        }
      ])
      .returning()
      .execute();

    // Create declined friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1.id,
        addressee_id: user2.id,
        status: 'declined'
      })
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(0);
  });

  it('should handle users with no friend requests', async () => {
    // Create users but no friend requests
    const [user1] = await db.insert(usersTable)
      .values({
        email: user1Input.email,
        password_hash: user1Input.password,
        name: user1Input.name
      })
      .returning()
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toEqual([]);
  });

  it('should return friends with correct user data structure', async () => {
    // Create two users with avatar_url
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: user1Input.email,
          password_hash: user1Input.password,
          name: user1Input.name
        },
        {
          email: user2Input.email,
          password_hash: user2Input.password,
          name: user2Input.name,
          avatar_url: 'https://example.com/avatar.jpg'
        }
      ])
      .returning()
      .execute();

    // Create accepted friend request
    await db.insert(friendRequestsTable)
      .values({
        requester_id: user1.id,
        addressee_id: user2.id,
        status: 'accepted'
      })
      .execute();

    const result = await getFriends(user1.id);

    expect(result).toHaveLength(1);
    const friend = result[0];
    
    // Verify all user fields are present
    expect(friend.id).toEqual(user2.id);
    expect(friend.email).toEqual('user2@test.com');
    expect(friend.password_hash).toEqual('password123');
    expect(friend.name).toEqual('User Two');
    expect(friend.avatar_url).toEqual('https://example.com/avatar.jpg');
    expect(friend.created_at).toBeInstanceOf(Date);
    expect(friend.updated_at).toBeInstanceOf(Date);
  });
});