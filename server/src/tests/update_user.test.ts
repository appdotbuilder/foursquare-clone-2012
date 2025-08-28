import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserInput } from '../schema';
import { updateUser } from '../handlers/update_user';
import { eq } from 'drizzle-orm';

describe('updateUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;

  beforeEach(async () => {
    // Create a test user before each test
    const result = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Original Name'
      })
      .returning()
      .execute();
    
    testUserId = result[0].id;
  });

  it('should update user name', async () => {
    const input: UpdateUserInput = {
      id: testUserId,
      name: 'Updated Name'
    };

    const result = await updateUser(input);

    // Verify returned data
    expect(result.id).toBe(testUserId);
    expect(result.name).toBe('Updated Name');
    expect(result.email).toBe('test@example.com');
    expect(result.password_hash).toBe('hashed_password');
    expect(result.avatar_url).toBeNull();
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should update user avatar_url', async () => {
    const input: UpdateUserInput = {
      id: testUserId,
      avatar_url: 'https://example.com/avatar.jpg'
    };

    const result = await updateUser(input);

    // Verify returned data
    expect(result.id).toBe(testUserId);
    expect(result.name).toBe('Original Name'); // Should remain unchanged
    expect(result.avatar_url).toBe('https://example.com/avatar.jpg');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update both name and avatar_url', async () => {
    const input: UpdateUserInput = {
      id: testUserId,
      name: 'New Name',
      avatar_url: 'https://example.com/new-avatar.jpg'
    };

    const result = await updateUser(input);

    // Verify returned data
    expect(result.id).toBe(testUserId);
    expect(result.name).toBe('New Name');
    expect(result.avatar_url).toBe('https://example.com/new-avatar.jpg');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should set avatar_url to null', async () => {
    // First set an avatar
    await db.update(usersTable)
      .set({ avatar_url: 'https://example.com/avatar.jpg' })
      .where(eq(usersTable.id, testUserId))
      .execute();

    const input: UpdateUserInput = {
      id: testUserId,
      avatar_url: null
    };

    const result = await updateUser(input);

    // Verify avatar_url was set to null
    expect(result.avatar_url).toBeNull();
  });

  it('should save changes to database', async () => {
    const input: UpdateUserInput = {
      id: testUserId,
      name: 'Database Test Name',
      avatar_url: 'https://example.com/db-test.jpg'
    };

    await updateUser(input);

    // Query database directly to verify changes were persisted
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUserId))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].name).toBe('Database Test Name');
    expect(users[0].avatar_url).toBe('https://example.com/db-test.jpg');
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update updated_at timestamp', async () => {
    // Get original timestamp
    const originalUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUserId))
      .execute();

    const originalUpdatedAt = originalUser[0].updated_at;

    // Wait a small amount to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const input: UpdateUserInput = {
      id: testUserId,
      name: 'Timestamp Test'
    };

    const result = await updateUser(input);

    // Verify updated_at was changed
    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should throw error for non-existent user', async () => {
    const input: UpdateUserInput = {
      id: 99999, // Non-existent ID
      name: 'Test Name'
    };

    await expect(updateUser(input)).rejects.toThrow(/User with id 99999 not found/i);
  });

  it('should handle partial updates correctly', async () => {
    // Update only name
    const nameOnlyInput: UpdateUserInput = {
      id: testUserId,
      name: 'Name Only Update'
    };

    const nameResult = await updateUser(nameOnlyInput);
    expect(nameResult.name).toBe('Name Only Update');
    expect(nameResult.avatar_url).toBeNull(); // Should remain unchanged

    // Update only avatar_url
    const avatarOnlyInput: UpdateUserInput = {
      id: testUserId,
      avatar_url: 'https://example.com/avatar-only.jpg'
    };

    const avatarResult = await updateUser(avatarOnlyInput);
    expect(avatarResult.name).toBe('Name Only Update'); // Should remain from previous update
    expect(avatarResult.avatar_url).toBe('https://example.com/avatar-only.jpg');
  });
});