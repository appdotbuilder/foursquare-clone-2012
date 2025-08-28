import { db } from '../db';
import { venuesTable } from '../db/schema';
import { type SearchVenuesInput, type Venue } from '../schema';
import { and, or, ilike, eq, SQL } from 'drizzle-orm';

export const searchVenues = async (input: SearchVenuesInput): Promise<Venue[]> => {
  try {
    // Build conditions array first
    const conditions: SQL<unknown>[] = [];
    
    // Add text search conditions if query is provided
    if (input.query && input.query.trim()) {
      const searchTerm = `%${input.query.trim()}%`;
      conditions.push(
        or(
          ilike(venuesTable.name, searchTerm),
          ilike(venuesTable.address, searchTerm)
        )!
      );
    }
    
    // Add category filter if provided
    if (input.category) {
      conditions.push(eq(venuesTable.category, input.category));
    }
    
    // Build the complete query in one go
    const baseQuery = db.select().from(venuesTable);
    
    // Apply where clause if conditions exist
    const queryWithWhere = conditions.length > 0
      ? baseQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions))
      : baseQuery;
    
    // Apply limit if provided
    const finalQuery = input.limit
      ? queryWithWhere.limit(input.limit)
      : queryWithWhere;
    
    const results = await finalQuery.execute();
    
    return results;
  } catch (error) {
    console.error('Venue search failed:', error);
    throw error;
  }
};