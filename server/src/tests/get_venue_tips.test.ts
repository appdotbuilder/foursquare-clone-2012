import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, venuesTable, tipsTable } from '../db/schema';
import { getVenueTips } from '../handlers/get_venue_tips';

describe('getVenueTips', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return tips for a venue ordered by most recent first', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();

    // Create test venue
    const [venue] = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    // Create tips at different times
    const [tip1] = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'First tip'
      })
      .returning()
      .execute();

    // Wait a bit to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    const [tip2] = await db.insert(tipsTable)
      .values({
        user_id: user.id,
        venue_id: venue.id,
        content: 'Second tip'
      })
      .returning()
      .execute();

    const tips = await getVenueTips(venue.id);

    expect(tips).toHaveLength(2);
    expect(tips[0].content).toEqual('Second tip'); // Most recent first
    expect(tips[1].content).toEqual('First tip');
    expect(tips[0].id).toBeDefined();
    expect(tips[0].user_id).toEqual(user.id);
    expect(tips[0].venue_id).toEqual(venue.id);
    expect(tips[0].created_at).toBeInstanceOf(Date);
    expect(tips[0].updated_at).toBeInstanceOf(Date);
  });

  it('should return empty array for venue with no tips', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();

    // Create test venue
    const [venue] = await db.insert(venuesTable)
      .values({
        name: 'Test Venue',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    const tips = await getVenueTips(venue.id);

    expect(tips).toHaveLength(0);
    expect(tips).toEqual([]);
  });

  it('should return empty array for non-existent venue', async () => {
    const tips = await getVenueTips(99999);

    expect(tips).toHaveLength(0);
    expect(tips).toEqual([]);
  });

  it('should only return tips for the specified venue', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        name: 'Test User'
      })
      .returning()
      .execute();

    // Create two test venues
    const [venue1] = await db.insert(venuesTable)
      .values({
        name: 'Venue 1',
        address: '123 Test St',
        category: 'restaurant',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    const [venue2] = await db.insert(venuesTable)
      .values({
        name: 'Venue 2',
        address: '456 Test Ave',
        category: 'coffee_shop',
        created_by_user_id: user.id
      })
      .returning()
      .execute();

    // Create tips for both venues
    await db.insert(tipsTable)
      .values([
        {
          user_id: user.id,
          venue_id: venue1.id,
          content: 'Venue 1 tip'
        },
        {
          user_id: user.id,
          venue_id: venue2.id,
          content: 'Venue 2 tip'
        }
      ])
      .execute();

    const venue1Tips = await getVenueTips(venue1.id);
    const venue2Tips = await getVenueTips(venue2.id);

    expect(venue1Tips).toHaveLength(1);
    expect(venue1Tips[0].content).toEqual('Venue 1 tip');
    expect(venue1Tips[0].venue_id).toEqual(venue1.id);

    expect(venue2Tips).toHaveLength(1);
    expect(venue2Tips[0].content).toEqual('Venue 2 tip');
    expect(venue2Tips[0].venue_id).toEqual(venue2.id);
  });
});