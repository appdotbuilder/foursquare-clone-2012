import { db } from '../db';
import { venuesTable } from '../db/schema';
import { type CreateVenueInput, type Venue } from '../schema';

export async function createVenue(userId: number, input: CreateVenueInput): Promise<Venue> {
  try {
    // Insert venue record
    const result = await db.insert(venuesTable)
      .values({
        name: input.name,
        address: input.address,
        category: input.category,
        latitude: input.latitude || null,
        longitude: input.longitude || null,
        created_by_user_id: userId
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Venue creation failed:', error);
    throw error;
  }
}