import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';

import PrintScreen from '../screens/PrintScreen';
import ReprintScreen from '../screens/ReprintScreen';
import ReprintDetailScreen from '../screens/ReprintDetailScreen';
import PutawayScreen from '../screens/PutawayScreen';
import IssueReservationScreen from '../screens/IssueReservationScreen';
import BinTransferScreen from '../screens/BinTransferListScreen';
import StorageTransferScreen from '../screens/StorageTransferScreen';
import StorageTransferDetailScreen from '../screens/StorageTransferDetailScreen';
import EmptyBinScreen from '../screens/EmptyBinScreen';
import PhysicalInventoryScreen from '../screens/PhysicalInventoryScreen';
import PrintDetailScreen from '../screens/PrintDetailScreen';
import QRPrintScreen from '../screens/QRPrintScreen';
import PutawayDetailScreen from '../screens/PutawayDetailScreen';
import IssueReservationDetailScreen from '../screens/IssueReservationDetailScreen';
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
        name="Issue Reservation"
        component={IssueReservationScreen}
      />
      <Stack.Screen
        name="IssueReservationDetail"
        component={IssueReservationDetailScreen}
        options={{title: 'Issue Reservation Detail'}}
      />
      <Stack.Screen
        name="IssueOrder"
        component={IssueOrderScreen}
        options={{title: 'Issue Order'}}
      />
      <Stack.Screen
        name="Bin Transfer"
        component={BinTransferScreen}
        options={{title: 'Bin-to-Bin Transfer'}}
      />
      <Stack.Screen
        name="Storage Transfer"
        component={StorageTransferScreen}
      />
      <Stack.Screen
        name="StorageTransferDetail"
        component={StorageTransferDetailScreen}
      />
      <Stack.Screen name="Empty Bin" component={EmptyBinScreen} />
      <Stack.Screen
        name="Physical Inventory"
        component={PhysicalInventoryScreen}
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