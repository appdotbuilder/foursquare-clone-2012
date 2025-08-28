import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, tipsTable } from '../db/schema';
import { type UpdateTipInput, type CreateUserInput, type CreateVenueInput } from '../schema';
import { updateTip } from '../handlers/update_tip';
import { eq, and } from 'drizzle-orm';

// Test data
const testUser: CreateUserInput = {
  email: 'testuser@example.com',
  password: 'password123',
  name: 'Test User'
};

const testVenue: CreateVenueInput = {
  name: 'Test Venue',
  address: '123 Test St',
  category: 'restaurant'
};

describe('updateTip', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update a tip successfully', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        email: testUser.email,
        password_hash: 'hashed_password',
        name: testUser.name
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: testVenue.name,
        address: testVenue.address,
        category: testVenue.category,
        created_by_user_id: user.id
      })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create tip
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'Original tip content'
      })
      .returning()
      .execute();
    const originalTip = tipResult[0];

    // Update the tip
    const updateInput: UpdateTipInput = {
      id: originalTip.id,
      content: 'Updated tip content'
    };

    const result = await updateTip(user.id, updateInput);

    // Verify the response
    expect(result.id).toEqual(originalTip.id);
    expect(result.user_id).toEqual(user.id);
    expect(result.venue_id).toEqual(venue.id);
    expect(result.content).toEqual('Updated tip content');
    expect(result.created_at).toEqual(originalTip.created_at);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThan(originalTip.updated_at.getTime());
  });

  it('should save updated tip to database', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        email: testUser.email,
        password_hash: 'hashed_password',
        name: testUser.name
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: testVenue.name,
        address: testVenue.address,
        category: testVenue.category,
        created_by_user_id: user.id
      })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create tip
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'Original tip content'
      })
      .returning()
      .execute();
    const originalTip = tipResult[0];

    // Update the tip
    const updateInput: UpdateTipInput = {
      id: originalTip.id,
      content: 'Updated tip content from database test'
    };

    await updateTip(user.id, updateInput);

    // Verify the tip was updated in database
    const updatedTip = await db.select()
      .from(tipsTable)
      .where(eq(tipsTable.id, originalTip.id))
      .limit(1)
      .execute();

    expect(updatedTip).toHaveLength(1);
    expect(updatedTip[0].content).toEqual('Updated tip content from database test');
    expect(updatedTip[0].updated_at).toBeInstanceOf(Date);
    expect(updatedTip[0].updated_at.getTime()).toBeGreaterThan(originalTip.updated_at.getTime());
    expect(updatedTip[0].created_at).toEqual(originalTip.created_at);
  });

  it('should throw error when tip does not exist', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        email: testUser.email,
        password_hash: 'hashed_password',
        name: testUser.name
      })
      .returning()
      .execute();
    const user = userResult[0];

    const updateInput: UpdateTipInput = {
      id: 999999, // Non-existent tip ID
      content: 'This should fail'
    };

    await expect(updateTip(user.id, updateInput)).rejects.toThrow(/tip not found or access denied/i);
  });

  it('should throw error when user tries to update another user\'s tip', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashed_password',
        name: 'User One'
      })
      .returning()
      .execute();
    const user1 = user1Result[0];

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashed_password',
        name: 'User Two'
      })
      .returning()
      .execute();
    const user2 = user2Result[0];

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: testVenue.name,
        address: testVenue.address,
        category: testVenue.category,
        created_by_user_id: user1.id
      })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create tip by user1
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: user1.id,
        venue_id: venue.id,
        content: 'User 1 tip content'
      })
      .returning()
      .execute();
    const tip = tipResult[0];

    // Try to update user1's tip as user2
    const updateInput: UpdateTipInput = {
      id: tip.id,
      content: 'User 2 trying to update user 1 tip'
    };

    await expect(updateTip(user2.id, updateInput)).rejects.toThrow(/tip not found or access denied/i);
  });

  it('should preserve all other tip fields when updating content', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        email: testUser.email,
        password_hash: 'hashed_password',
        name: testUser.name
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: testVenue.name,
        address: testVenue.address,
        category: testVenue.category,
        created_by_user_id: user.id
      })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create tip
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'Original tip for preservation test'
      })
      .returning()
      .execute();
    const originalTip = tipResult[0];

    // Update the tip
    const updateInput: UpdateTipInput = {
      id: originalTip.id,
      content: 'Updated content for preservation test'
    };

    const result = await updateTip(user.id, updateInput);

    // Verify all other fields are preserved
    expect(result.id).toEqual(originalTip.id);
    expect(result.user_id).toEqual(originalTip.user_id);
    expect(result.venue_id).toEqual(originalTip.venue_id);
    expect(result.created_at).toEqual(originalTip.created_at);
    expect(result.content).toEqual('Updated content for preservation test');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should handle foreign key constraint validation', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        email: testUser.email,
        password_hash: 'hashed_password',
        name: testUser.name
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create venue
    const venueResult = await db.insert(venuesTable)
      .values({
        name: testVenue.name,
        address: testVenue.address,
        category: testVenue.category,
        created_by_user_id: user.id
      })
      .returning()
      .execute();
    const venue = venueResult[0];

    // Create tip
    const tipResult = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'Original tip content'
      })
      .returning()
      .execute();
    const tip = tipResult[0];

    // Valid update should work
    const updateInput: UpdateTipInput = {
      id: tip.id,
      content: 'Valid updated content'
    };

    const result = await updateTip(user.id, updateInput);
    expect(result.content).toEqual('Valid updated content');

    // Verify tip still exists with proper relationships
    const verificationQuery = await db.select()
      .from(tipsTable)
      .where(and(
        eq(tipsTable.id, tip.id),
        eq(tipsTable.user_id, user.id),
        eq(tipsTable.venue_id, venue.id)
      ))
      .limit(1)
      .execute();

    expect(verificationQuery).toHaveLength(1);
    expect(verificationQuery[0].content).toEqual('Valid updated content');
  });
});