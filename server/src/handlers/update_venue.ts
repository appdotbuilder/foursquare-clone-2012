import { db } from '../db';
import { venuesTable } from '../db/schema';
import { type UpdateVenueInput, type Venue } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function updateVenue(userId: number, input: UpdateVenueInput): Promise<Venue> {
  try {
    // First verify the venue exists and the user is the creator
    const existingVenues = await db.select()
      .from(venuesTable)
      .where(
        and(
          eq(venuesTable.id, input.id),
          eq(venuesTable.created_by_user_id, userId)
        )
      )
      .execute();

    if (existingVenues.length === 0) {
      throw new Error('Venue not found or you do not have permission to update it');
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.name !== undefined) {
      updateData.name = input.name;
    }

    if (input.address !== undefined) {
      updateData.address = input.address;
    }

    if (input.category !== undefined) {
      updateData.category = input.category;
    }

    if (input.latitude !== undefined) {
      updateData.latitude = input.latitude;
    }

    if (input.longitude !== undefined) {
      updateData.longitude = input.longitude;
    }

    // Update the venue
    const result = await db.update(venuesTable)
      .set(updateData)
      .where(eq(venuesTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Venue update failed:', error);
    throw error;
  }
}