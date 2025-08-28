import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  createUserInputSchema,
  loginInputSchema,
  updateUserInputSchema,
  sendFriendRequestInputSchema,
  respondToFriendRequestInputSchema,
  createVenueInputSchema,
  updateVenueInputSchema,
  searchVenuesInputSchema,
  createCheckinInputSchema,
  createTipInputSchema,
  updateTipInputSchema,
  createPhotoInputSchema,
  getActivityFeedInputSchema
} from './schema';

// Import handlers
import { createUser } from './handlers/create_user';
import { loginUser } from './handlers/login_user';
import { updateUser } from './handlers/update_user';
import { getUser } from './handlers/get_user';
import { sendFriendRequest } from './handlers/send_friend_request';
import { respondToFriendRequest } from './handlers/respond_to_friend_request';
import { getFriends } from './handlers/get_friends';
import { getPendingFriendRequests } from './handlers/get_pending_friend_requests';
import { createVenue } from './handlers/create_venue';
import { updateVenue } from './handlers/update_venue';
import { deleteVenue } from './handlers/delete_venue';
import { searchVenues } from './handlers/search_venues';
import { getVenue } from './handlers/get_venue';
import { createCheckin } from './handlers/create_checkin';
import { getUserCheckins } from './handlers/get_user_checkins';
import { getVenueCheckins } from './handlers/get_venue_checkins';
import { createTip } from './handlers/create_tip';
import { updateTip } from './handlers/update_tip';
import { deleteTip } from './handlers/delete_tip';
import { getVenueTips } from './handlers/get_venue_tips';
import { createPhoto } from './handlers/create_photo';
import { deletePhoto } from './handlers/delete_photo';
import { getVenuePhotos } from './handlers/get_venue_photos';
import { getActivityFeed } from './handlers/get_activity_feed';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User Management
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  loginUser: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => loginUser(input)),

  updateUser: publicProcedure
    .input(updateUserInputSchema)
    .mutation(({ input }) => updateUser(input)),

  getUser: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUser(input.userId)),

  // Friend Management
  sendFriendRequest: publicProcedure
    .input(z.object({ requesterId: z.number() }).merge(sendFriendRequestInputSchema))
    .mutation(({ input }) => sendFriendRequest(input.requesterId, { addressee_id: input.addressee_id })),

  respondToFriendRequest: publicProcedure
    .input(z.object({ userId: z.number() }).merge(respondToFriendRequestInputSchema))
    .mutation(({ input }) => respondToFriendRequest(input.userId, { request_id: input.request_id, status: input.status })),

  getFriends: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getFriends(input.userId)),

  getPendingFriendRequests: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getPendingFriendRequests(input.userId)),

  // Venue Management
  createVenue: publicProcedure
    .input(z.object({ userId: z.number() }).merge(createVenueInputSchema))
    .mutation(({ input }) => createVenue(input.userId, {
      name: input.name,
      address: input.address,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude
    })),

  updateVenue: publicProcedure
    .input(z.object({ userId: z.number() }).merge(updateVenueInputSchema))
    .mutation(({ input }) => updateVenue(input.userId, {
      id: input.id,
      name: input.name,
      address: input.address,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude
    })),

  deleteVenue: publicProcedure
    .input(z.object({ userId: z.number(), venueId: z.number() }))
    .mutation(({ input }) => deleteVenue(input.userId, input.venueId)),

  searchVenues: publicProcedure
    .input(searchVenuesInputSchema)
    .query(({ input }) => searchVenues(input)),

  getVenue: publicProcedure
    .input(z.object({ venueId: z.number() }))
    .query(({ input }) => getVenue(input.venueId)),

  // Check-ins
  createCheckin: publicProcedure
    .input(z.object({ userId: z.number() }).merge(createCheckinInputSchema))
    .mutation(({ input }) => createCheckin(input.userId, { venue_id: input.venue_id })),

  getUserCheckins: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserCheckins(input.userId)),

  getVenueCheckins: publicProcedure
    .input(z.object({ venueId: z.number() }))
    .query(({ input }) => getVenueCheckins(input.venueId)),

  // Tips
  createTip: publicProcedure
    .input(z.object({ userId: z.number() }).merge(createTipInputSchema))
    .mutation(({ input }) => createTip(input.userId, { venue_id: input.venue_id, content: input.content })),

  updateTip: publicProcedure
    .input(z.object({ userId: z.number() }).merge(updateTipInputSchema))
    .mutation(({ input }) => updateTip(input.userId, { id: input.id, content: input.content })),

  deleteTip: publicProcedure
    .input(z.object({ userId: z.number(), tipId: z.number() }))
    .mutation(({ input }) => deleteTip(input.userId, input.tipId)),

  getVenueTips: publicProcedure
    .input(z.object({ venueId: z.number() }))
    .query(({ input }) => getVenueTips(input.venueId)),

  // Photos
  createPhoto: publicProcedure
    .input(z.object({ userId: z.number() }).merge(createPhotoInputSchema))
    .mutation(({ input }) => createPhoto(input.userId, { venue_id: input.venue_id, image_url: input.image_url })),

  deletePhoto: publicProcedure
    .input(z.object({ userId: z.number(), photoId: z.number() }))
    .mutation(({ input }) => deletePhoto(input.userId, input.photoId)),

  getVenuePhotos: publicProcedure
    .input(z.object({ venueId: z.number() }))
    .query(({ input }) => getVenuePhotos(input.venueId)),

  // Activity Feed
  getActivityFeed: publicProcedure
    .input(z.object({ userId: z.number() }).merge(getActivityFeedInputSchema))
    .query(({ input }) => getActivityFeed(input.userId, { limit: input.limit })),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();