import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = `http://${window.location.hostname}:5000/api`;

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [artisans, setArtisans] = useState([]);
  const [items, setItems] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);

  useEffect(() => {
    // In a real app, you'd have login first. We'll skip for this prototype.
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Assuming no auth required for simple prototype viewing, or add mock token
      const resArtisans = await axios.get(`${API_URL}/artisans`);
      setArtisans(resArtisans.data);

      const resItems = await axios.get(`${API_URL}/items`);
      setItems(resItems.data);

      const resOrders = await axios.get(`${API_URL}/workorders`);
      setWorkOrders(resOrders.data);
    } catch (error) {
      console.error("Error fetching data", error);
    }
  };

  const renderDashboard = () => (
    <div className="card">
      <h2>Dashboard</h2>
      <p>Total Artisans: {artisans.length}</p>
      <p>Pending Work Orders: {workOrders.filter(w => w.status === 'PENDING').length}</p>
      <p>Total Items: {items.length}</p>
    </div>
  );

  const renderArtisans = () => (
    <div className="card">
      <h2>Artisans (Karigars)</h2>
      <button onClick={() => alert("Add Karigar Modal")}>Add New Karigar</button>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Pending Balance</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {artisans.map(a => (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>{a.phone || '-'}</td>
              <td>₹{a.balance}</td>
              <td>
                <button onClick={() => alert(`Details for ${a.name}`)}>View Details</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderWorkOrders = () => (
    <div className="card">
      <h2>Work Orders</h2>
      <button onClick={() => alert("Add Work Order Modal")}>Assign New Work</button>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Artisan</th>
            <th>Item / Process</th>
            <th>Quantity</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {workOrders.map(w => (
            <tr key={w.id}>
              <td>#{w.id}</td>
              <td>{w.artisan?.name}</td>
              <td>{w.itemProcess?.item?.name} - {w.itemProcess?.process?.name}</td>
              <td>{w.quantity}</td>
              <td>{w.status}</td>
              <td>
                {w.status === 'PENDING' && <button>Complete</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="container">
      <div className="sidebar">
        <h2>Imitation Biz</h2>
        <ul>
          <li onClick={() => setActiveTab('dashboard')}>Dashboard</li>
          <li onClick={() => setActiveTab('artisans')}>Karigars</li>
          <li onClick={() => setActiveTab('workorders')}>Work Orders</li>
          <li onClick={() => setActiveTab('items')}>Items & Processes</li>
          <li onClick={() => setActiveTab('materials')}>Raw Materials</li>
        </ul>
      </div>
      <div className="main-content">
        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'artisans' && renderArtisans()}
        {activeTab === 'workorders' && renderWorkOrders()}
        {activeTab === 'items' && <div className="card"><h2>Items Management</h2><p>Configure items and their multi-step manufacturing processes here.</p></div>}
        {activeTab === 'materials' && <div className="card"><h2>Raw Materials</h2><p>Manage raw material stock (Diamond, Metal, etc.).</p></div>}
      </div>
    </div>
  );
}

export default App;
