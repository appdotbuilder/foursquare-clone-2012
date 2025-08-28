import { type SendFriendRequestInput, type FriendRequest } from '../schema';

export async function sendFriendRequest(requesterId: number, input: SendFriendRequestInput): Promise<FriendRequest> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is creating a new friend request between the requester
    // and addressee, persisting it in the database with 'pending' status.
    return Promise.resolve({
        id: 0, // Placeholder ID
        requester_id: requesterId,
        addressee_id: input.addressee_id,
        status: 'pending',
        created_at: new Date(),
        updated_at: new Date()
    } as FriendRequest);
}