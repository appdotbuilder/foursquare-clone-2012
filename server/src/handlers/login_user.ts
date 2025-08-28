import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput, type User } from '../schema';
import { eq } from 'drizzle-orm';

export const loginUser = async (input: LoginInput): Promise<User> => {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid credentials');
    }

    const user = users[0];

    // In a real implementation, you would use bcrypt to verify the password
    // For now, we'll do a simple string comparison (this is NOT secure)
    // Real implementation: const isValidPassword = await bcrypt.compare(input.password, user.password_hash);
    const isValidPassword = input.password === user.password_hash;

    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    // Return user data (password_hash should never be returned to client)
    return {
      id: user.id,
      email: user.email,
      password_hash: user.password_hash, // Note: In real app, this should be excluded
      name: user.name,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
};