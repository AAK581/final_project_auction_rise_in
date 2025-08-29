import type { Principal } from '@dfinity/principal';
import type { ActorMethod } from '@dfinity/agent';
import type { IDL } from '@dfinity/candid';

export interface AuctionStats {
  'total_items' : bigint,
  'total_bids' : bigint,
  'completed_items' : bigint,
  'active_items' : bigint,
}
export interface Bid {
  'timestamp' : bigint,
  'amount' : bigint,
  'bidder' : Principal,
}
export interface CreateItemRequest {
  'title' : string,
  'starting_price' : bigint,
  'description' : string,
}
export interface Item {
  'id' : bigint,
  'status' : ItemStatus,
  'title' : string,
  'starting_price' : bigint,
  'owner' : Principal,
  'description' : string,
  'highest_bidder' : [] | [Principal],
  'created_at' : bigint,
  'current_highest_bid' : bigint,
  'bid_count' : bigint,
  'new_owner' : [] | [Principal],
}
export type ItemStatus = { 'Stopped' : null } |
  { 'Active' : null };
export type Result = { 'Ok' : bigint } |
  { 'Err' : string };
export type Result_1 = { 'Ok' : string } |
  { 'Err' : string };
export interface UpdateItemRequest {
  'title' : [] | [string],
  'starting_price' : [] | [bigint],
  'description' : [] | [string],
}
export interface _SERVICE {
  'bid_for_item' : ActorMethod<[bigint, bigint], Result_1>,
  'get_active_items' : ActorMethod<[], Array<Item>>,
  'get_all_items' : ActorMethod<[], Array<Item>>,
  'get_auction_stats' : ActorMethod<[], AuctionStats>,
  'get_item' : ActorMethod<[bigint], [] | [Item]>,
  'get_item_bids' : ActorMethod<[bigint], Array<Bid>>,
  'get_item_with_highest_price' : ActorMethod<[], [] | [Item]>,
  'get_items_count' : ActorMethod<[], bigint>,
  'get_most_bid_item' : ActorMethod<[], [] | [Item]>,
  'get_user_items' : ActorMethod<[Principal], Array<Item>>,
  'get_user_won_items' : ActorMethod<[Principal], Array<Item>>,
  'list_item' : ActorMethod<[CreateItemRequest], Result>,
  'stop_item_listing' : ActorMethod<[bigint], Result_1>,
  'update_item_listing' : ActorMethod<[bigint, UpdateItemRequest], Result_1>,
}
export declare const idlFactory: IDL.InterfaceFactory;
export declare const init: (args: { IDL: typeof IDL }) => IDL.Type[];
