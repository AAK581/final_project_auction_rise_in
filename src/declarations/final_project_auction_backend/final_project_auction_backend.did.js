export const idlFactory = ({ IDL }) => {
  const Result_1 = IDL.Variant({ 'Ok' : IDL.Text, 'Err' : IDL.Text });
  const ItemStatus = IDL.Variant({ 'Stopped' : IDL.Null, 'Active' : IDL.Null });
  const Item = IDL.Record({
    'id' : IDL.Nat64,
    'status' : ItemStatus,
    'title' : IDL.Text,
    'starting_price' : IDL.Nat64,
    'owner' : IDL.Principal,
    'description' : IDL.Text,
    'highest_bidder' : IDL.Opt(IDL.Principal),
    'created_at' : IDL.Nat64,
    'current_highest_bid' : IDL.Nat64,
    'bid_count' : IDL.Nat64,
    'new_owner' : IDL.Opt(IDL.Principal),
  });
  const AuctionStats = IDL.Record({
    'total_items' : IDL.Nat64,
    'total_bids' : IDL.Nat64,
    'completed_items' : IDL.Nat64,
    'active_items' : IDL.Nat64,
  });
  const Bid = IDL.Record({
    'timestamp' : IDL.Nat64,
    'amount' : IDL.Nat64,
    'bidder' : IDL.Principal,
  });
  const CreateItemRequest = IDL.Record({
    'title' : IDL.Text,
    'starting_price' : IDL.Nat64,
    'description' : IDL.Text,
  });
  const Result = IDL.Variant({ 'Ok' : IDL.Nat64, 'Err' : IDL.Text });
  const UpdateItemRequest = IDL.Record({
    'title' : IDL.Opt(IDL.Text),
    'starting_price' : IDL.Opt(IDL.Nat64),
    'description' : IDL.Opt(IDL.Text),
  });
  return IDL.Service({
    'bid_for_item' : IDL.Func([IDL.Nat64, IDL.Nat64], [Result_1], []),
    'get_active_items' : IDL.Func([], [IDL.Vec(Item)], ['query']),
    'get_all_items' : IDL.Func([], [IDL.Vec(Item)], ['query']),
    'get_auction_stats' : IDL.Func([], [AuctionStats], ['query']),
    'get_item' : IDL.Func([IDL.Nat64], [IDL.Opt(Item)], ['query']),
    'get_item_bids' : IDL.Func([IDL.Nat64], [IDL.Vec(Bid)], ['query']),
    'get_item_with_highest_price' : IDL.Func([], [IDL.Opt(Item)], ['query']),
    'get_items_count' : IDL.Func([], [IDL.Nat64], ['query']),
    'get_most_bid_item' : IDL.Func([], [IDL.Opt(Item)], ['query']),
    'get_user_items' : IDL.Func([IDL.Principal], [IDL.Vec(Item)], ['query']),
    'get_user_won_items' : IDL.Func(
        [IDL.Principal],
        [IDL.Vec(Item)],
        ['query'],
      ),
    'list_item' : IDL.Func([CreateItemRequest], [Result], []),
    'stop_item_listing' : IDL.Func([IDL.Nat64], [Result_1], []),
    'update_item_listing' : IDL.Func(
        [IDL.Nat64, UpdateItemRequest],
        [Result_1],
        [],
      ),
  });
};
export const init = ({ IDL }) => { return []; };
