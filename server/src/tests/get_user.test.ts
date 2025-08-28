import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { getUser } from '../handlers/get_user';

describe('getUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return a user when user exists', async () => {
    // Create a test user
    const testUser = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password123',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    // Fetch the user
    const result = await getUser(userId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(userId);
    expect(result!.email).toEqual('test@example.com');
    expect(result!.password_hash).toEqual('hashed_password123');
    expect(result!.name).toEqual('Test User');
    expect(result!.avatar_url).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when user does not exist', async () => {
    const result = await getUser(999);

    expect(result).toBeNull();
  });

  it('should return user with avatar_url when set', async () => {
    // Create a test user with avatar
    const testUser = await db.insert(usersTable)
      .values({
        email: 'avatar@example.com',
        password_hash: 'hashed_password456',
        name: 'Avatar User',
        avatar_url: 'https://example.com/avatar.jpg'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    // Fetch the user
    const result = await getUser(userId);

    expect(result).not.toBeNull();
    expect(result!.avatar_url).toEqual('https://example.com/avatar.jpg');
    expect(result!.name).toEqual('Avatar User');
    expect(result!.email).toEqual('avatar@example.com');
  });

  it('should handle multiple users correctly', async () => {
    // Create multiple test users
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

    const user1Id = users[0].id;
    const user2Id = users[1].id;

    // Fetch first user
    const result1 = await getUser(user1Id);
    expect(result1).not.toBeNull();
    expect(result1!.name).toEqual('User One');
    expect(result1!.email).toEqual('user1@example.com');

    // Fetch second user
    const result2 = await getUser(user2Id);
    expect(result2).not.toBeNull();
    expect(result2!.name).toEqual('User Two');
    expect(result2!.email).toEqual('user2@example.com');

    // Ensure we got different users
    expect(result1!.id).not.toEqual(result2!.id);
  });

  it('should handle zero as user ID', async () => {
    const result = await getUser(0);
    expect(result).toBeNull();
  });

  it('should handle negative user ID', async () => {
    const result = await getUser(-1);
    expect(result).toBeNull();
  });
});