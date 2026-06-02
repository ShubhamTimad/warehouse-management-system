import React, { useState } from 'react';

import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';

import AssetListScreen from './src/screens/AssetListScreen';
import AssetDetailScreen from './src/screens/AssetDetailScreen';

import OrderListScreen from './src/screens/OrderListScreen';
import OrderDetailScreen from './src/screens/OrderDetailScreen';

import AssetInformationScreen from './src/screens/AssetInformationScreen';

export default function App() {

  const [screen, setScreen] = useState('login');

  const [selectedAsset, setSelectedAsset] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);

  // Asset List Screen
  if (screen === 'assetList') {
    return (
      <AssetListScreen
        onBack={() => setScreen('home')}
        onAssetSelect={(asset: any) => {
          setSelectedAsset(asset);
          setScreen('assetDetail');
        }}
      />
    );
  }

  // Asset Detail Screen
  if (screen === 'assetDetail') {
    return (
      <AssetDetailScreen
        asset={selectedAsset}
        onBack={() => setScreen('assetList')}
      />
    );
  }

  // Order List Screen
  if (screen === 'orderList') {
    return (
      <OrderListScreen
        onBack={() => setScreen('home')}
        onOrderSelect={(order: any) => {
          setSelectedOrder(order);
          setScreen('orderDetail');
        }}
      />
    );
  }

  // Order Detail Screen
  if (screen === 'orderDetail') {
    return (
      <OrderDetailScreen
        order={selectedOrder}
        onBack={() => setScreen('orderList')}
      />
    );
  }

  // Asset Information Screen
  if (screen === 'assetInfo') {
    return (
      <AssetInformationScreen
        onBack={() => setScreen('home')}
      />
    );
  }

  // Home Screen
  if (screen === 'home') {
    return (
      <HomeScreen
        onAssetPress={() => setScreen('assetList')}
        onOrderPress={() => setScreen('orderList')}
        onAssetInfoPress={() => setScreen('assetInfo')}
        onLogout={() => setScreen('login')}
      />
    );
  }

  // Login Screen
  return (
    <LoginScreen
      onLogin={() => setScreen('home')}
    />
  );
}
