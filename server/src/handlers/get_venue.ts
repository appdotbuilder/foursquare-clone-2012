import { db } from '../db';
import { venuesTable } from '../db/schema';
import { type Venue } from '../schema';
import { eq } from 'drizzle-orm';

export const getVenue = async (venueId: number): Promise<Venue | null> => {
  try {
    // Query venue by ID
    const result = await db.select()
      .from(venuesTable)
      .where(eq(venuesTable.id, venueId))
      .execute();

    // Return null if venue not found
    if (result.length === 0) {
      return null;
    }

    const venue = result[0];
    
    // Return venue with proper type conversions
    return {
      ...venue,
      latitude: venue.latitude !== null ? parseFloat(venue.latitude.toString()) : null,
      longitude: venue.longitude !== null ? parseFloat(venue.longitude.toString()) : null
    };
  } catch (error) {
    console.error('Get venue failed:', error);
    throw error;
  }
};