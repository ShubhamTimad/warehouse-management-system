import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { HeaderBackButton } from '../components/ScreenHeader';
import { Colors } from '../constants';

import LoginScreen from '../screens/auth/LoginScreen';
import DashboardScreen from '../screens/dashboard/DashboardScreen';

import PrintScreen from '../screens/print/PrintScreen';
import ReprintScreen from '../screens/reprint/ReprintScreen';
import ReprintDetailScreen from '../screens/reprint/ReprintDetailScreen';
import PutawayScreen from '../screens/putaway/PutawayScreen';
import TransferOrderListScreen from '../screens/transfer/TransferOrderListScreen';
import TransferOrderDetailScreen from '../screens/transfer/TransferOrderDetailScreen';
import StorageTransferScreen from '../screens/transfer/StorageTransferScreen';
import EmptyBinScreen from '../screens/empty-bin/EmptyBinScreen';
import PhysicalInventoryScreen from '../screens/inventory/PhysicalInventoryScreen';
import PhysicalScanCountScreen from '../screens/inventory/PhysicalScanCountScreen';
import PrintDetailScreen from '../screens/print/PrintDetailScreen';
import PutawayDetailScreen from '../screens/putaway/PutawayDetailScreen';
import IssueMasterListScreen from '../screens/issue/IssueMasterListScreen';
import IssueMasterDetailScreen from '../screens/issue/IssueMasterDetailScreen';
import ReturnMasterListScreen from '../screens/return/ReturnMasterListScreen';
import ReturnMasterDetailScreen from '../screens/return/ReturnMasterDetailScreen';
import LabelScreen from '../screens/dashboard/LabelScreen';
import IssueScreen from '../screens/dashboard/IssueScreen';
import TransferScreen from '../screens/dashboard/TransferScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={({ navigation }) => ({
        headerShown: true,
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        headerLeftContainerStyle: styles.headerSide,
        headerRightContainerStyle: styles.headerSide,
        headerLeft: navigation.canGoBack()
          ? () => <HeaderBackButton onPress={() => navigation.goBack()} />
          : undefined,
        headerRight: navigation.canGoBack()
          ? () => <View style={styles.headerBalance} />
          : undefined,
      })}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Dashboard" component={DashboardScreen} />

      <Stack.Screen name="Print" component={PrintScreen} options={{ title: 'Print Label' }} />
      <Stack.Screen
        name="Reprint"
        component={ReprintScreen}
        options={{ title: 'Label Reprint' }}
      />
      <Stack.Screen
        name="ReprintDetail"
        component={ReprintDetailScreen}
        options={{ title: 'Label Reprint' }}
      />
      <Stack.Screen name="Putaway" component={PutawayScreen} options={{ title: 'Putaway' }} />
      <Stack.Screen
        name="PutawayDetail"
        component={PutawayDetailScreen}
        options={{ title: 'Putaway Detail' }}
      />
      <Stack.Screen
        name="IssueMasterList"
        component={IssueMasterListScreen}
      />
      <Stack.Screen
        name="IssueMasterDetail"
        component={IssueMasterDetailScreen}
        options={{ title: 'Issue Detail' }}
      />
      <Stack.Screen
        name="ReturnMasterList"
        component={ReturnMasterListScreen}
      />
      <Stack.Screen
        name="ReturnMasterDetail"
        component={ReturnMasterDetailScreen}
        options={{ title: 'Return Detail' }}
      />
      <Stack.Screen
        name="Bin Transfer"
        component={TransferOrderListScreen}
        initialParams={{ transferType: 'BIN' }}
        options={{ title: 'Bin to Bin' }}
      />
      <Stack.Screen
        name="Warehouse Transfer"
        component={TransferOrderListScreen}
        initialParams={{ transferType: 'WAREHOUSE' }}
        options={{ title: 'WH to WH' }}
      />
      <Stack.Screen
        name="Plant Transfer"
        component={TransferOrderListScreen}
        initialParams={{ transferType: 'PLANT' }}
        options={{ title: 'Plant to Plant' }}
      />
      <Stack.Screen
        name="Transfer Order Detail"
        component={TransferOrderDetailScreen}
        options={{ title: 'Order Detail' }}
      />
      <Stack.Screen
        name="Storage Transfer"
        component={StorageTransferScreen}
        options={{ title: 'Storage to Storage' }}
      />
      <Stack.Screen name="Empty Bin" component={EmptyBinScreen} />
      <Stack.Screen
        name="Physical Inventory"
        component={PhysicalInventoryScreen}
        options={{ title: 'Physical Inventory' }}
      />
      <Stack.Screen
        name="PhysicalScanCount"
        component={PhysicalScanCountScreen}
        options={{ title: 'Physical Count' }}
      />
      <Stack.Screen
        name="PrintDetail"
        component={PrintDetailScreen}
        options={{ title: 'Label Print' }}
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

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.white,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  headerSide: {
    paddingHorizontal: 12,
  },
  headerBalance: {
    width: 32,
    height: 32,
  },
});
