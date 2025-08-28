import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { loginUser } from '../handlers/login_user';

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test user data
  const testUser = {
    email: 'test@example.com',
    password_hash: 'testpassword123', // In real app, this would be hashed
    name: 'Test User',
    avatar_url: null
  };

  const loginInput: LoginInput = {
    email: 'test@example.com',
    password: 'testpassword123'
  };

  it('should successfully login with valid credentials', async () => {
    // Create test user first
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const result = await loginUser(loginInput);

    // Verify returned user data
    expect(result.email).toEqual(testUser.email);
    expect(result.name).toEqual(testUser.name);
    expect(result.avatar_url).toEqual(testUser.avatar_url);
    expect(result.password_hash).toEqual(testUser.password_hash);
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent email', async () => {
    const invalidEmailInput: LoginInput = {
      email: 'nonexistent@example.com',
      password: 'anypassword'
    };

    await expect(loginUser(invalidEmailInput)).rejects.toThrow(/invalid credentials/i);
  });

  it('should throw error for incorrect password', async () => {
    // Create test user first
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const wrongPasswordInput: LoginInput = {
      email: 'test@example.com',
      password: 'wrongpassword'
    };

    await expect(loginUser(wrongPasswordInput)).rejects.toThrow(/invalid credentials/i);
  });

  it('should handle user with avatar_url', async () => {
    const userWithAvatar = {
      ...testUser,
      avatar_url: 'https://example.com/avatar.jpg'
    };

    // Create test user with avatar
    await db.insert(usersTable)
      .values(userWithAvatar)
      .execute();

    const result = await loginUser(loginInput);

    expect(result.avatar_url).toEqual('https://example.com/avatar.jpg');
    expect(result.email).toEqual(testUser.email);
    expect(result.name).toEqual(testUser.name);
  });

  it('should return correct user when multiple users exist', async () => {
    // Create multiple test users
    const user1 = {
      email: 'user1@example.com',
      password_hash: 'password1',
      name: 'User One',
      avatar_url: null
    };

    const user2 = {
      email: 'user2@example.com',
      password_hash: 'password2',
      name: 'User Two',
      avatar_url: null
    };

    await db.insert(usersTable)
      .values([user1, user2])
      .execute();

    // Login as user2
    const loginAsUser2: LoginInput = {
      email: 'user2@example.com',
      password: 'password2'
    };

    const result = await loginUser(loginAsUser2);

    expect(result.email).toEqual('user2@example.com');
    expect(result.name).toEqual('User Two');
    expect(result.password_hash).toEqual('password2');
  });
});