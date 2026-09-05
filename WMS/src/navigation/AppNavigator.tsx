import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';

import PrintScreen from '../screens/PrintScreen';
import ReprintScreen from '../screens/ReprintScreen';
import ReprintDetailScreen from '../screens/ReprintDetailScreen';
import PutawayScreen from '../screens/PutawayScreen';
import BinTransferScreen from '../screens/BinTransferListScreen';
import BinTransferDetailScreen from '../screens/BinTransferDetailScreen';
import StorageTransferScreen from '../screens/StorageTransferScreen';
import WarehouseTransferScreen from '../screens/WarehouseTransferScreen';
import PlantTransferScreen from '../screens/PlantTransferScreen';
import EmptyBinScreen from '../screens/EmptyBinScreen';
import PhysicalInventoryScreen from '../screens/PhysicalInventoryScreen';
import PhysicalInventoryDetailScreen from '../screens/PhysicalInventoryDetailScreen';
import PhysicalInventoryBinCountScreen from '../screens/PhysicalInventoryBinCountScreen';
import PrintDetailScreen from '../screens/PrintDetailScreen';
import QRPrintScreen from '../screens/QRPrintScreen';
import PutawayDetailScreen from '../screens/PutawayDetailScreen';
import IssueMasterListScreen from '../screens/IssueMasterListScreen';
import IssueMasterDetailScreen from '../screens/IssueMasterDetailScreen';
import ReturnMasterListScreen from '../screens/ReturnMasterListScreen';
import ReturnMasterDetailScreen from '../screens/ReturnMasterDetailScreen';
import LabelScreen from '../screens/LabelScreen';
import IssueScreen from '../screens/IssueScreen';
import TransferScreen from '../screens/TransferScreen';
import IssueOrderScreen from '../screens/IssueOrderScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: true,
      }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Dashboard" component={DashboardScreen} />

      <Stack.Screen name="Print" component={PrintScreen} options={{title: 'Label Print'}} />
      <Stack.Screen
        name="Reprint"
        component={ReprintScreen}
        options={{title: 'Label Reprint'}}
      />
      <Stack.Screen
        name="ReprintDetail"
        component={ReprintDetailScreen}
        options={{title: 'Label Reprint'}}
      />
      <Stack.Screen name="Putaway" component={PutawayScreen} options={{title: 'Putaway'}} />
      <Stack.Screen
        name="PutawayDetail"
        component={PutawayDetailScreen}
        options={{title: 'Putaway Detail'}}
      />
      <Stack.Screen
        name="IssueMasterList"
        component={IssueMasterListScreen}
      />
      <Stack.Screen
        name="IssueMasterDetail"
        component={IssueMasterDetailScreen}
        options={{title: 'Issue Detail'}}
      />
      <Stack.Screen
        name="ReturnMasterList"
        component={ReturnMasterListScreen}
      />
      <Stack.Screen
        name="ReturnMasterDetail"
        component={ReturnMasterDetailScreen}
        options={{title: 'Return Detail'}}
      />
      <Stack.Screen
        name="Bin Transfer"
        component={BinTransferScreen}
        options={{title: 'Bin to Bin • Step 1: Pick'}}
      />
      <Stack.Screen
        name="BinTransferDetail"
        component={BinTransferDetailScreen}
        options={{title: 'Bin to Bin • Step 2: Transfer'}}
      />
      <Stack.Screen
        name="Storage Transfer"
        component={StorageTransferScreen}
        options={{title: 'Storage to Storage'}}
      />
      <Stack.Screen
        name="Warehouse Transfer"
        component={WarehouseTransferScreen}
        options={{title: 'WH to WH Transfer'}}
      />
      <Stack.Screen
        name="Plant Transfer"
        component={PlantTransferScreen}
        options={{title: 'Plant to Plant Transfer'}}
      />
      <Stack.Screen name="Empty Bin" component={EmptyBinScreen} />
      <Stack.Screen
        name="Physical Inventory"
        component={PhysicalInventoryScreen}
        options={{title: 'Physical Inventory'}}
      />
      <Stack.Screen
        name="PhysicalInventoryDetail"
        component={PhysicalInventoryDetailScreen}
        options={{title: 'Inventory Count'}}
      />
      <Stack.Screen
        name="PhysicalInventoryBinCount"
        component={PhysicalInventoryBinCountScreen}
        options={{title: 'Guided Counting Scanner'}}
      />
      <Stack.Screen
        name="PrintDetail"
        component={PrintDetailScreen}
        options={{title: 'Label Print'}}
      />

      <Stack.Screen
        name="QRPrint"
        component={QRPrintScreen}
        options={{title: 'QR Preview'}}
      />

      <Stack.Screen
          name="Label"
          component={LabelScreen}
      />

      <Stack.Screen
        name="Issue"
        component={IssueScreen}
      />

      <Stack.Screen
        name='Transfer'
        component={TransferScreen}
      />  

    </Stack.Navigator>

  );
}
