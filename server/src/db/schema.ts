import { serial, text, pgTable, timestamp, integer, pgEnum, real } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const friendRequestStatusEnum = pgEnum('friend_request_status', ['pending', 'accepted', 'declined']);
export const venueCategoryEnum = pgEnum('venue_category', [
  'restaurant', 'coffee_shop', 'bar', 'park', 'home', 'shop', 'entertainment', 'other'
]);
export const activityTypeEnum = pgEnum('activity_type', ['checkin', 'tip', 'photo']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  name: text('name').notNull(),
  avatar_url: text('avatar_url'), // Nullable by default
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Friend requests table
export const friendRequestsTable = pgTable('friend_requests', {
  id: serial('id').primaryKey(),
  requester_id: integer('requester_id').references(() => usersTable.id).notNull(),
  addressee_id: integer('addressee_id').references(() => usersTable.id).notNull(),
  status: friendRequestStatusEnum('status').default('pending').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Venues table
export const venuesTable = pgTable('venues', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  category: venueCategoryEnum('category').notNull(),
  latitude: real('latitude'), // Nullable by default
  longitude: real('longitude'), // Nullable by default
  created_by_user_id: integer('created_by_user_id').references(() => usersTable.id).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Check-ins table
export const checkinsTable = pgTable('checkins', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  venue_id: integer('venue_id').references(() => venuesTable.id).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Tips table
export const tipsTable = pgTable('tips', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  venue_id: integer('venue_id').references(() => venuesTable.id).notNull(),
  content: text('content').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Photos table
export const photosTable = pgTable('photos', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  venue_id: integer('venue_id').references(() => venuesTable.id).notNull(),
  image_url: text('image_url').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Activity feed table
export const activityFeedTable = pgTable('activity_feed', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id).notNull(),
  venue_id: integer('venue_id').references(() => venuesTable.id).notNull(),
  activity_type: activityTypeEnum('activity_type').notNull(),
  activity_id: integer('activity_id').notNull(), // References checkin, tip, or photo id
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  sentFriendRequests: many(friendRequestsTable, { relationName: 'requester' }),
  receivedFriendRequests: many(friendRequestsTable, { relationName: 'addressee' }),
  createdVenues: many(venuesTable),
  checkins: many(checkinsTable),
  tips: many(tipsTable),
  photos: many(photosTable),
  activities: many(activityFeedTable)
}));

export const friendRequestsRelations = relations(friendRequestsTable, ({ one }) => ({
  requester: one(usersTable, {
    fields: [friendRequestsTable.requester_id],
    references: [usersTable.id],
    relationName: 'requester'
  }),
  addressee: one(usersTable, {
    fields: [friendRequestsTable.addressee_id],
    references: [usersTable.id],
    relationName: 'addressee'
  })
}));

export const venuesRelations = relations(venuesTable, ({ one, many }) => ({
  creator: one(usersTable, {
    fields: [venuesTable.created_by_user_id],
    references: [usersTable.id]
  }),
  checkins: many(checkinsTable),
  tips: many(tipsTable),
  photos: many(photosTable),
  activities: many(activityFeedTable)
}));

export const checkinsRelations = relations(checkinsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [checkinsTable.user_id],
    references: [usersTable.id]
  }),
  venue: one(venuesTable, {
    fields: [checkinsTable.venue_id],
    references: [venuesTable.id]
  })
}));

export const tipsRelations = relations(tipsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [tipsTable.user_id],
    references: [usersTable.id]
  }),
  venue: one(venuesTable, {
    fields: [tipsTable.venue_id],
    references: [venuesTable.id]
  })
}));

export const photosRelations = relations(photosTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [photosTable.user_id],
    references: [usersTable.id]
  }),
  venue: one(venuesTable, {
    fields: [photosTable.venue_id],
    references: [venuesTable.id]
  })
}));

export const activityFeedRelations = relations(activityFeedTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [activityFeedTable.user_id],
    references: [usersTable.id]
  }),
  venue: one(venuesTable, {
    fields: [activityFeedTable.venue_id],
    references: [venuesTable.id]
  })
}));

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  friendRequests: friendRequestsTable,
  venues: venuesTable,
  checkins: checkinsTable,
  tips: tipsTable,
  photos: photosTable,
  activityFeed: activityFeedTable
};