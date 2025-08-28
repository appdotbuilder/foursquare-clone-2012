import { z } from 'zod';

// User schemas
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  name: z.string(),
  avatar_url: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

export const createUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1)
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const updateUserInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  avatar_url: z.string().nullable().optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Friend Request schemas
export const friendRequestStatusSchema = z.enum(['pending', 'accepted', 'declined']);

export const friendRequestSchema = z.object({
  id: z.number(),
  requester_id: z.number(),
  addressee_id: z.number(),
  status: friendRequestStatusSchema,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type FriendRequest = z.infer<typeof friendRequestSchema>;

export const sendFriendRequestInputSchema = z.object({
  addressee_id: z.number()
});

export type SendFriendRequestInput = z.infer<typeof sendFriendRequestInputSchema>;

export const respondToFriendRequestInputSchema = z.object({
  request_id: z.number(),
  status: z.enum(['accepted', 'declined'])
});

export type RespondToFriendRequestInput = z.infer<typeof respondToFriendRequestInputSchema>;

// Venue schemas
export const venueCategorySchema = z.enum([
  'restaurant', 'coffee_shop', 'bar', 'park', 'home', 'shop', 'entertainment', 'other'
]);

export const venueSchema = z.object({
  id: z.number(),
  name: z.string(),
  address: z.string(),
  category: venueCategorySchema,
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  created_by_user_id: z.number(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Venue = z.infer<typeof venueSchema>;

export const createVenueInputSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  category: venueCategorySchema,
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional()
});

export type CreateVenueInput = z.infer<typeof createVenueInputSchema>;

export const updateVenueInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  category: venueCategorySchema.optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional()
});

export type UpdateVenueInput = z.infer<typeof updateVenueInputSchema>;

export const searchVenuesInputSchema = z.object({
  query: z.string().optional(),
  category: venueCategorySchema.optional(),
  limit: z.number().int().positive().optional()
});

export type SearchVenuesInput = z.infer<typeof searchVenuesInputSchema>;

// Check-in schemas
export const checkinSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  venue_id: z.number(),
  created_at: z.coerce.date()
});

export type Checkin = z.infer<typeof checkinSchema>;

export const createCheckinInputSchema = z.object({
  venue_id: z.number()
});

export type CreateCheckinInput = z.infer<typeof createCheckinInputSchema>;

// Tip schemas
export const tipSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  venue_id: z.number(),
  content: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Tip = z.infer<typeof tipSchema>;

export const createTipInputSchema = z.object({
  venue_id: z.number(),
  content: z.string().min(1)
});

export type CreateTipInput = z.infer<typeof createTipInputSchema>;

export const updateTipInputSchema = z.object({
  id: z.number(),
  content: z.string().min(1)
});

export type UpdateTipInput = z.infer<typeof updateTipInputSchema>;

// Photo schemas
export const photoSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  venue_id: z.number(),
  image_url: z.string(),
  created_at: z.coerce.date()
});

export type Photo = z.infer<typeof photoSchema>;

export const createPhotoInputSchema = z.object({
  venue_id: z.number(),
  image_url: z.string().url()
});

export type CreatePhotoInput = z.infer<typeof createPhotoInputSchema>;

// Activity Feed schemas
export const activityTypeSchema = z.enum(['checkin', 'tip', 'photo']);

export const activityFeedItemSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  venue_id: z.number(),
  activity_type: activityTypeSchema,
  activity_id: z.number(), // ID of the specific activity (checkin_id, tip_id, or photo_id)
  created_at: z.coerce.date()
});

export type ActivityFeedItem = z.infer<typeof activityFeedItemSchema>;

export const getActivityFeedInputSchema = z.object({
  limit: z.number().int().positive().optional()
});

export type GetActivityFeedInput = z.infer<typeof getActivityFeedInputSchema>;