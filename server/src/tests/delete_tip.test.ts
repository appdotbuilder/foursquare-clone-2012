import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, tipsTable } from '../db/schema';
import { deleteTip } from '../handlers/delete_tip';
import { eq } from 'drizzle-orm';

describe('deleteTip', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a tip when user is the author', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = users[0].id;

    // Create test venue
    const venues = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venues[0].id;

    // Create test tip
    const tips = await db.insert(tipsTable)
      .values({
        user_id: userId,
        venue_id: venueId,
        content: 'Great food here!'
      })
      .returning()
      .execute();
    const tipId = tips[0].id;

    // Delete the tip
    const result = await deleteTip(userId, tipId);

    // Should return true indicating successful deletion
    expect(result).toBe(true);

    // Verify tip is deleted from database
    const remainingTips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.id, tipId))
      .execute();

    expect(remainingTips).toHaveLength(0);
  });

  it('should return false when tip does not exist', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = users[0].id;

    // Try to delete non-existent tip
    const result = await deleteTip(userId, 99999);

    // Should return false indicating no deletion occurred
    expect(result).toBe(false);
  });

  it('should return false when user is not the tip author', async () => {
    // Create first user (tip author)
    const authors = await db.insert(usersTable)
      .values({
        email: 'author@example.com',
        password_hash: 'hashed_password',
        name: 'Tip Author'
      })
      .returning()
      .execute();
    const authorId = authors[0].id;

    // Create second user (not the author)
    const otherUsers = await db.insert(usersTable)
      .values({
        email: 'other@example.com',
        password_hash: 'hashed_password',
        name: 'Other User'
      })
      .returning()
      .execute();
    const otherUserId = otherUsers[0].id;

    // Create test venue
    const venues = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: authorId
      })
      .returning()
      .execute();
    const venueId = venues[0].id;

    // Create tip by first user
    const tips = await db.insert(tipsTable)
      .values({
        user_id: authorId,
        venue_id: venueId,
        content: 'Great food here!'
      })
      .returning()
      .execute();
    const tipId = tips[0].id;

    // Try to delete tip with second user (not the author)
    const result = await deleteTip(otherUserId, tipId);

    // Should return false indicating no deletion occurred
    expect(result).toBe(false);

    // Verify tip still exists in database
    const remainingTips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.id, tipId))
      .execute();

    expect(remainingTips).toHaveLength(1);
    expect(remainingTips[0].content).toBe('Great food here!');
    expect(remainingTips[0].user_id).toBe(authorId);
  });

  it('should handle multiple tips correctly', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();
    const userId = users[0].id;

    // Create test venue
    const venues = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: userId
      })
      .returning()
      .execute();
    const venueId = venues[0].id;

    // Create multiple tips
    const tipResults = await db.insert(tipsTable)
      .values([
        {
          user_id: userId,
          venue_id: venueId,
          content: 'First tip'
        },
        {
          user_id: userId,
          venue_id: venueId,
          content: 'Second tip'
        }
      ])
      .returning()
      .execute();

    const firstTipId = tipResults[0].id;
    const secondTipId = tipResults[1].id;

    // Delete first tip
    const result1 = await deleteTip(userId, firstTipId);
    expect(result1).toBe(true);

    // Verify first tip is deleted but second remains
    const remainingTips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.venue_id, venueId))
      .execute();

    expect(remainingTips).toHaveLength(1);
    expect(remainingTips[0].id).toBe(secondTipId);
    expect(remainingTips[0].content).toBe('Second tip');

    // Delete second tip
    const result2 = await deleteTip(userId, secondTipId);
    expect(result2).toBe(true);

    // Verify all tips are deleted
    const finalTips = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.venue_id, venueId))
      .execute();

    expect(finalTips).toHaveLength(0);
  });
});