use candid::{CandidType, Decode, Deserialize, Encode, Principal};
use ic_stable_structures::memory_manager::{MemoryId, MemoryManager, VirtualMemory};
use ic_stable_structures::{DefaultMemoryImpl, StableBTreeMap, Storable};
use ic_stable_structures::storable::Bound;
use std::{borrow::Cow, cell::RefCell};

type Memory = VirtualMemory<DefaultMemoryImpl>;
const MAX_VALUE_SIZE: u32 = 1000;

#[derive(CandidType, Deserialize, Clone, Debug)]
pub enum ItemStatus {
    Active,
    Stopped,
}

#[derive(CandidType, Deserialize, Clone, Debug)]
pub struct Item {
    pub id: u64,
    pub title: String,
    pub description: String,
    pub owner: Principal,
    pub status: ItemStatus,
    pub starting_price: u64,
    pub current_highest_bid: u64,
    pub highest_bidder: Option<Principal>,
    pub new_owner: Option<Principal>,
    pub created_at: u64,
    pub bid_count: u64,
}

#[derive(CandidType, Deserialize, Clone, Debug)]
pub struct Bid {
    pub bidder: Principal,
    pub amount: u64,
    pub timestamp: u64,
}

#[derive(CandidType, Deserialize)]
pub struct CreateItemRequest {
    pub title: String,
    pub description: String,
    pub starting_price: u64,
}

#[derive(CandidType, Deserialize)]
pub struct UpdateItemRequest {
    pub title: Option<String>,
    pub description: Option<String>,
    pub starting_price: Option<u64>,
}

#[derive(CandidType, Deserialize)]
pub struct AuctionStats {
    pub total_items: u64,
    pub active_items: u64,
    pub completed_items: u64,
    pub total_bids: u64,
}


impl Storable for Item {

    fn to_bytes(&self) -> Cow<'_, [u8]> {
        Cow::Owned(Encode!(self).unwrap())
    }

    fn from_bytes(bytes: Cow<[u8]>) -> Self {
        Decode!(bytes.as_ref(), Self).unwrap()
    }

    fn into_bytes(self) -> Vec<u8> {
        Encode!(&self).unwrap()
    }

    const BOUND: Bound = Bound::Bounded {
        max_size: MAX_VALUE_SIZE,
        is_fixed_size: false,
    };
}

impl Storable for Bid {

    fn to_bytes(&self) -> Cow<'_, [u8]> {
        Cow::Owned(Encode!(self).unwrap())
    }

    fn from_bytes(bytes: Cow<[u8]>) -> Self {
        Decode!(bytes.as_ref(), Self).unwrap()
    }

    fn into_bytes(self) -> Vec<u8> {
        Encode!(&self).unwrap()
    }

    const BOUND: Bound = Bound::Bounded {
        max_size: MAX_VALUE_SIZE,
        is_fixed_size: false,
    };
}


thread_local! {
    static MEMORY_MANAGER: RefCell<MemoryManager<DefaultMemoryImpl>> = RefCell::new(
        MemoryManager::init(DefaultMemoryImpl::default())
    );

    //Items storage: item_id -> item
    static ITEMS: RefCell<StableBTreeMap<u64, Item, Memory>> = RefCell::new(
        StableBTreeMap::init(
            MEMORY_MANAGER.with(|m| m.borrow().get(MemoryId::new(0))),
        )
    );

    //Bids storage: (item_id, bid_id) -> Bid
    static BIDS: RefCell<StableBTreeMap<(u64, u64), Bid, Memory>> = RefCell::new(
        StableBTreeMap::init(
            MEMORY_MANAGER.with(|m| m.borrow().get(MemoryId::new(1)))
        )
    );

    //Item counter
    static ITEM_COUNTER: RefCell<u64> = RefCell::new(0);

    //Bid counter for each item: item_id -> bid_count
    static BID_COUNTERS: RefCell<StableBTreeMap<u64, u64, Memory>> = RefCell::new(
        StableBTreeMap::init(
            MEMORY_MANAGER.with(|m| m.borrow().get(MemoryId::new(2))),
        )
    );
}

fn get_current_time() -> u64 {
    ic_cdk::api::time()
}

fn get_caller() -> Principal {
    ic_cdk::api::msg_caller()
}

fn get_next_item_id() -> u64 {
    ITEM_COUNTER.with(|counter| {
        let mut counter = counter.borrow_mut();
        *counter += 1;
        *counter
    })
}

fn get_next_bid_id(item_id: u64) -> u64 {
    BID_COUNTERS.with(|counters| {
        let mut counters = counters.borrow_mut();
        let current_count = counters.get(&item_id).unwrap_or(0);
        let new_count = current_count + 1;
        counters.insert(item_id, new_count);
        new_count
    })
}



#[ic_cdk::update]
fn list_item(request: CreateItemRequest) -> Result<u64, String> {
    let caller = get_caller();

    if request.title.trim().is_empty() {
        return Err("Title cannot be empty".to_string());
    }

    if request.starting_price == 0 {
        return Err("Starting price must be greater than 0".to_string());
    }

    let item_id = get_next_item_id();

    let item = Item {
        id: item_id,
        title: request.title,
        description: request.description,
        owner: caller,
        status: ItemStatus::Active,
        starting_price: request.starting_price,
        current_highest_bid: request.starting_price,
        highest_bidder: None,
        new_owner: None,
        created_at: get_current_time(),
        bid_count: 0,
    };

    ITEMS.with(|items| {
        items.borrow_mut().insert(item_id, item);
    });

    Ok(item_id)
}

#[ic_cdk::update]
fn bid_for_item(item_id: u64, amount: u64) -> Result<String, String> {
    let caller = get_caller();

    if amount == 0 {
        return Err("Bid amount must be greater than 0".to_string());
    }

    ITEMS.with(|items| {
        let mut items = items.borrow_mut();
        match items.get(&item_id) {
            Some(mut item) => {
                if matches!(item.status, ItemStatus::Stopped) {
                    return Err("Item auction has ended".to_string());
                }

                if item.owner == caller {
                    return Err("Owner cannot bid on their own item".to_string());
                }

                if amount <= item.current_highest_bid {
                    return Err(format!("Bid must be higher than the current highest bid of {}", item.current_highest_bid));
                }

                //Create bid
                let bid_id = get_next_bid_id(item_id);
                let bid = Bid {
                    bidder: caller,
                    amount,
                    timestamp: get_current_time(),
                };

                //Store the bid
                BIDS.with(|bids| {
                    bids.borrow_mut().insert((item_id, bid_id), bid);
                });

                //Update item
                item.current_highest_bid = amount;
                item.highest_bidder = Some(caller);
                item.bid_count += 1;

                items.insert(item_id, item);

                Ok("Bid placed successfully".to_string())
            }
            None => Err("Item not found".to_string()),
        }
    })
}


#[ic_cdk::update]
fn update_item_listing(item_id: u64, request: UpdateItemRequest) -> Result<String, String> {
    let caller = get_caller();

    ITEMS.with(|items| {
        let mut items = items.borrow_mut();
        match items.get(&item_id) {
            Some(mut item) => {
                if item.owner != caller {
                    return Err("Only the owner can update the item listing".to_string());
                }

                if let Some(title) = request.title {
                    if title.trim().is_empty() {
                        return Err("Title cannot be empty".to_string());
                    }
                    item.title = title.trim().to_string();
                }

                if let Some(description) = request.description {
                    item.description = description.trim().to_string();
                }

                if let Some(starting_price) = request.starting_price {
                    if starting_price == 0 {
                        return Err("Starting price must be greater than 0".to_string());
                    }

                    if item.bid_count > 0 && starting_price != item.starting_price {
                        return Err("Cannot change starting price after bids have been placed".to_string());
                    }

                    item.starting_price = starting_price;

                    if item.bid_count == 0 {
                        item.current_highest_bid = starting_price;
                    }
                }

                items.insert(item_id, item);

                Ok("Item listing updated successfully".to_string())
            }
            None => Err("Item not found".to_string()),
        }
    })
}


#[ic_cdk::update]
fn stop_item_listing(item_id: u64) -> Result<String, String> {
    let caller = get_caller();

    ITEMS.with(|items| {
        let mut items = items.borrow_mut();
        match items.get(&item_id) {
            Some(mut item) => {

                if item.owner != caller {
                    return Err("Only the owner can stop the item listing".to_string());
                }

                if matches!(item.status, ItemStatus::Stopped) {
                    return Err("Item auction is already stopped".to_string());
                }

                item.status = ItemStatus::Stopped;
                item.new_owner = item.highest_bidder;

                items.insert(item.id, item.clone());

                match item.highest_bidder {
                    Some(bidder) => Ok(format!("Auction stopped. Item won by bidder: {} for {} tokens", bidder, item.current_highest_bid)),
                    None => Ok("Auction stopped. No bids were placed".to_string()),
                }
            }
            None => Err("Item not found".to_string()),
        }
    })
}



#[ic_cdk::query]
fn get_item(item_id: u64) -> Option<Item> {
    ITEMS.with(|items| items.borrow().get(&item_id))
}

#[ic_cdk::query]
fn get_all_items() -> Vec<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut result = Vec::new();
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                result.push(item);
            }
    }

        result
    })
}

#[ic_cdk::query]
fn get_active_items() -> Vec<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut result = Vec::new();
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                if matches!(item.status, ItemStatus::Active) {
                    result.push(item);
                }
            }
        }

        result
    })
}


#[ic_cdk::query]
fn get_items_count() -> u64 {
    ITEMS.with(|items| items.borrow().len())
}

#[ic_cdk::query]
fn get_item_with_highest_price() -> Option<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut highest_item: Option<Item> = None;
        let mut highest_price: u64 = 0;
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                if item.current_highest_bid > highest_price {
                    highest_price = item.current_highest_bid;
                    highest_item = Some(item);
                }
            }
        }

        highest_item
    })
}


#[ic_cdk::query]
fn get_most_bid_item() -> Option<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut most_bid_item: Option<Item> = None;
        let mut highest_bid_count: u64 = 0;
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                if item.bid_count > highest_bid_count {
                    highest_bid_count = item.bid_count;
                    most_bid_item = Some(item);
                }
            }
        }
        most_bid_item
    })
}


#[ic_cdk::query]
fn get_item_bids(item_id: u64) -> Vec<Bid> {
    BIDS.with(|bids| {
        let bids_map = bids.borrow();
        let mut result = Vec::new();

        let bid_count = BID_COUNTERS.with(|counters| {
            counters.borrow().get(&item_id).unwrap_or(0)
        });

        for bid_id in 1..=bid_count {
            if let Some(bid) = bids_map.get(&(item_id, bid_id)) {
                result.push(bid);
            }
        }
        result
    })
}


#[ic_cdk::query]
fn get_user_items(user: Principal) -> Vec<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut result = Vec::new();
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                if item.owner == user {
                    result.push(item);
                }
            }
        }
        result
    })
}


#[ic_cdk::query]
fn get_user_won_items(user: Principal) -> Vec<Item> {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut result = Vec::new();
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                if item.new_owner == Some(user) {
                    result.push(item);
                }
            }
        }
        result
    })
}

#[ic_cdk::query]
fn get_auction_stats() -> AuctionStats {
    ITEMS.with(|items| {
        let items_map = items.borrow();
        let mut active_count = 0;
        let mut completed_count = 0;
        let mut total_bids = 0;
        let count = items_map.len();

        for i in 1..count + 100 {
            if let Some(item) = items_map.get(&i) {
                match item.status {
                    ItemStatus::Active => active_count += 1,
                    ItemStatus::Stopped => completed_count += 1,
                }
                total_bids += item.bid_count;
            }
        }

        AuctionStats {
            total_items: count,
            active_items: active_count,
            completed_items: completed_count,
            total_bids,
        }
    })
}


ic_cdk::export_candid!();