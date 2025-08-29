import { useState, useEffect } from 'react';
import { final_project_auction_backend } from 'declarations/final_project_auction_backend';
import { Principal } from '@dfinity/principal';

function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentView, setCurrentView] = useState('all');
  const [auctionStats, setAuctionStats] = useState(null);
  const [featuredItems, setFeaturedItems] = useState({ highest: null, mostBid: null });
  const [selectedItemBids, setSelectedItemBids] = useState({});

  // Form states
  const [newItem, setNewItem] = useState({
    title: '',
    description: '',
    starting_price: ''
  });
  const [bidAmount, setBidAmount] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadItems();
  }, [currentView]);

  const loadData = async () => {
    await Promise.all([
      loadItems(),
      loadAuctionStats(),
      loadFeaturedItems()
    ]);
  };

  const loadItems = async () => {
    try {
      setLoading(true);
      let itemsData;
      
      if (currentView === 'active') {
        itemsData = await final_project_auction_backend.get_active_items();
      } else if (currentView === 'my_items') {
        // Use anonymous principal as placeholder - in production would use actual user principal
        itemsData = await final_project_auction_backend.get_user_items(Principal.anonymous());
      } else if (currentView === 'won_items') {
        itemsData = await final_project_auction_backend.get_user_won_items(Principal.anonymous());
      } else {
        // Default to all items
        itemsData = await final_project_auction_backend.get_all_items();
      }
      
      setItems(itemsData);
    } catch (err) {
      setError('Failed to load items: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadAuctionStats = async () => {
    try {
      const stats = await final_project_auction_backend.get_auction_stats();
      setAuctionStats(stats);
    } catch (err) {
      console.error('Failed to load auction stats:', err);
    }
  };

  const loadFeaturedItems = async () => {
    try {
      const [highest, mostBid] = await Promise.all([
        final_project_auction_backend.get_item_with_highest_price(),
        final_project_auction_backend.get_most_bid_item()
      ]);
      setFeaturedItems({ highest: highest[0] || null, mostBid: mostBid[0] || null });
    } catch (err) {
      console.error('Failed to load featured items:', err);
    }
  };

  const loadItemBids = async (itemId) => {
    try {
      const bids = await final_project_auction_backend.get_item_bids(BigInt(itemId));
      setSelectedItemBids(prev => ({ ...prev, [itemId]: bids }));
    } catch (err) {
      console.error('Failed to load item bids:', err);
    }
  };

  const createItem = async (e) => {
    e.preventDefault();
    if (!newItem.title || !newItem.description || !newItem.starting_price) {
      setError('All fields are required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const result = await final_project_auction_backend.list_item({
        title: newItem.title,
        description: newItem.description,
        starting_price: BigInt(newItem.starting_price)
      });

      if ('Ok' in result) {
        setSuccess(`Item created successfully with ID: ${result.Ok}`);
        setNewItem({ title: '', description: '', starting_price: '' });
        loadData();
      } else {
        setError(result.Err);
      }
    } catch (err) {
      setError('Failed to create item: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const placeBid = async (itemId) => {
    if (!bidAmount) {
      setError('Bid amount is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const result = await final_project_auction_backend.bid_for_item(
        BigInt(itemId), 
        BigInt(bidAmount)
      );

      if ('Ok' in result) {
        setSuccess(result.Ok);
        setBidAmount('');
        setSelectedItemId('');
        loadData();
      } else {
        setError(result.Err);
      }
    } catch (err) {
      setError('Failed to place bid: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const stopAuction = async (itemId) => {
    try {
      setLoading(true);
      setError('');
      
      const result = await final_project_auction_backend.stop_item_listing(BigInt(itemId));

      if ('Ok' in result) {
        setSuccess(result.Ok);
        loadData();
      } else {
        setError(result.Err);
      }
    } catch (err) {
      setError('Failed to stop auction: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const clearMessages = () => {
    setError('');
    setSuccess('');
  };

  const toggleBidHistory = (itemId) => {
    if (selectedItemBids[itemId]) {
      // Hide bids
      setSelectedItemBids(prev => {
        const newState = { ...prev };
        delete newState[itemId];
        return newState;
      });
    } else {
      // Load and show bids
      loadItemBids(itemId);
    }
  };

  return (
    <div className="container">
      <div className="header">
        <h1>Decentralized Auction Platform</h1>
        <p>Create, bid, and manage auctions on the Internet Computer</p>
      </div>

      {/* Messages */}
      {error && (
        <div className="message error">
          {error}
          <button className="message-close" onClick={clearMessages}>×</button>
        </div>
      )}
      {success && (
        <div className="message success">
          {success}
          <button className="message-close" onClick={clearMessages}>×</button>
        </div>
      )}

      <div className="grid">
        {/* Create Item Form */}
        <div className="card">
          <h2>List New Item</h2>
          <form onSubmit={createItem} className="form">
            <div className="form-group">
              <label className="form-label">Title</label>
              <input
                type="text"
                value={newItem.title}
                onChange={(e) => setNewItem({...newItem, title: e.target.value})}
                className="form-input"
                placeholder="Enter item title"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                value={newItem.description}
                onChange={(e) => setNewItem({...newItem, description: e.target.value})}
                className="form-textarea"
                placeholder="Enter item description"
                rows="4"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Starting Price</label>
              <input
                type="number"
                min="1"
                value={newItem.starting_price}
                onChange={(e) => setNewItem({...newItem, starting_price: e.target.value})}
                className="form-input"
                placeholder="Enter starting price"
              />
            </div>
            
            <button type="submit" disabled={loading} className="btn btn-primary btn-full">
              {loading ? 'Creating...' : 'Create Auction'}
            </button>
          </form>
        </div>

        {/* Enhanced Stats */}
        <div className="card">
          <h2>Platform Statistics</h2>
          {auctionStats && (
            <div className="stats">
              <div className="stat-item">
                <span className="stat-label">Total Items:</span>
                <span className="stat-value primary">{Number(auctionStats.total_items)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Active Auctions:</span>
                <span className="stat-value success">{Number(auctionStats.active_items)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Completed:</span>
                <span className="stat-value danger">{Number(auctionStats.completed_items)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Total Bids:</span>
                <span className="stat-value">{Number(auctionStats.total_bids)}</span>
              </div>
            </div>
          )}
          
          <button
            onClick={loadData}
            disabled={loading}
            className="btn btn-secondary btn-full"
            style={{ marginTop: '1.5rem' }}
          >
            {loading ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      {/* Featured Items */}
      {(featuredItems.highest || featuredItems.mostBid) && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2>Featured Auctions</h2>
          <div className="grid">
            {featuredItems.highest && (
              <div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem', color: '#4299e1' }}>
                  Highest Price Item
                </h3>
                <p style={{ margin: '0.25rem 0' }}><strong>{featuredItems.highest.title}</strong></p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.9rem', color: '#718096' }}>
                  Current bid: {Number(featuredItems.highest.current_highest_bid)}
                </p>
              </div>
            )}
            {featuredItems.mostBid && (
              <div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem', color: '#48bb78' }}>
                  Most Popular Item
                </h3>
                <p style={{ margin: '0.25rem 0' }}><strong>{featuredItems.mostBid.title}</strong></p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.9rem', color: '#718096' }}>
                  Total bids: {Number(featuredItems.mostBid.bid_count)}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View Selector */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => { setCurrentView('all'); }}
            className={`btn btn-small ${currentView === 'all' ? 'btn-primary' : 'btn-secondary'}`}
          >
            All Items
          </button>
          <button
            onClick={() => { setCurrentView('active'); }}
            className={`btn btn-small ${currentView === 'active' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Active Only
          </button>
          <button
            onClick={() => { setCurrentView('my_items'); }}
            className={`btn btn-small ${currentView === 'my_items' ? 'btn-primary' : 'btn-secondary'}`}
          >
            My Items
          </button>
          <button
            onClick={() => { setCurrentView('won_items'); }}
            className={`btn btn-small ${currentView === 'won_items' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Items Won
          </button>
        </div>
      </div>

      {/* Items Grid */}
      <div className="items-section">
        <div className="items-header">
          <h2>
            {currentView === 'all' && 'All Auctions'}
            {currentView === 'active' && 'Active Auctions'}
            {currentView === 'my_items' && 'My Items'}
            {currentView === 'won_items' && 'Items Won'}
          </h2>
        </div>
        
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📦</div>
            <p className="empty-text">
              {currentView === 'all' && 'No items available. Create the first auction!'}
              {currentView === 'active' && 'No active auctions at the moment.'}
              {currentView === 'my_items' && 'You haven\'t listed any items yet.'}
              {currentView === 'won_items' && 'You haven\'t won any auctions yet.'}
            </p>
          </div>
        ) : (
          <div className="items-grid">
            {items.map((item) => (
              <div key={Number(item.id)} className="item-card">
                <div className="item-card-body">
                  <div className="item-header">
                    <h3 className="item-title">{item.title}</h3>
                    <span className={`item-status ${
                      'Active' in item.status ? 'active' : 'stopped'
                    }`}>
                      {'Active' in item.status ? 'Active' : 'Stopped'}
                    </span>
                  </div>
                  
                  <p className="item-description">{item.description}</p>
                  
                  <div className="item-details">
                    <div className="item-detail">
                      <span className="item-detail-label">Starting Price:</span>
                      <span className="item-detail-value">{Number(item.starting_price)}</span>
                    </div>
                    <div className="item-detail">
                      <span className="item-detail-label">Current Bid:</span>
                      <span className="item-detail-value highlight">{Number(item.current_highest_bid)}</span>
                    </div>
                    <div className="item-detail">
                      <span className="item-detail-label">Total Bids:</span>
                      <span className="item-detail-value">{Number(item.bid_count)}</span>
                    </div>
                    {item.highest_bidder.length > 0 && (
                      <div className="item-bidder">
                        Highest Bidder: {item.highest_bidder[0].toString().substring(0, 12)}...
                      </div>
                    )}
                  </div>

                  {/* Bid History Toggle */}
                  {Number(item.bid_count) > 0 && (
                    <div style={{ marginBottom: '1rem' }}>
                      <button
                        onClick={() => toggleBidHistory(Number(item.id))}
                        className="btn btn-secondary btn-small btn-full"
                      >
                        {selectedItemBids[Number(item.id)] ? 'Hide Bid History' : 'Show Bid History'}
                      </button>
                      
                      {selectedItemBids[Number(item.id)] && (
                        <div style={{ 
                          marginTop: '0.75rem', 
                          padding: '0.75rem', 
                          backgroundColor: '#f8f9fa', 
                          borderRadius: '6px',
                          maxHeight: '200px',
                          overflowY: 'auto'
                        }}>
                          <h4 style={{ fontSize: '0.875rem', marginBottom: '0.5rem', color: '#4a5568' }}>
                            Bid History ({selectedItemBids[Number(item.id)].length} bids)
                          </h4>
                          {selectedItemBids[Number(item.id)].map((bid, index) => (
                            <div key={index} style={{ 
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              fontSize: '0.75rem',
                              padding: '0.25rem 0',
                              borderBottom: index < selectedItemBids[Number(item.id)].length - 1 ? '1px solid #e2e8f0' : 'none'
                            }}>
                              <span>{bid.bidder.toString().substring(0, 8)}...</span>
                              <span style={{ fontWeight: '600' }}>{Number(bid.amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {'Active' in item.status && (
                    <div className="bidding-section">
                      <div className="bid-input-group">
                        <input
                          type="number"
                          min={Number(item.current_highest_bid) + 1}
                          value={selectedItemId === item.id.toString() ? bidAmount : ''}
                          onChange={(e) => {
                            setBidAmount(e.target.value);
                            setSelectedItemId(item.id.toString());
                          }}
                          className="bid-input"
                          placeholder={`Min: ${Number(item.current_highest_bid) + 1}`}
                        />
                        <button
                          onClick={() => placeBid(item.id)}
                          disabled={loading || selectedItemId !== item.id.toString() || !bidAmount}
                          className="btn btn-success btn-small"
                        >
                          Bid
                        </button>
                      </div>
                      
                      <button
                        onClick={() => stopAuction(item.id)}
                        disabled={loading}
                        className="btn btn-danger btn-full btn-small"
                      >
                        Stop Auction
                      </button>
                    </div>
                  )}

                  {'Stopped' in item.status && item.new_owner.length > 0 && (
                    <div className="winner-announcement">
                      <h4 className="winner-title">Auction Complete</h4>
                      <p className="winner-details">
                        <strong>Winner:</strong> {item.new_owner[0].toString().substring(0, 15)}...
                      </p>
                      <p className="winner-details">
                        <strong>Final Price:</strong> {Number(item.current_highest_bid)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;