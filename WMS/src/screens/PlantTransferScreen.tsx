import React from 'react';

import WarehouseTransferScreen from './WarehouseTransferScreen';

/** Plant-to-plant: destination plant selection (same as web), not warehouse chips. */
export default function PlantTransferScreen(props: any) {
  return <WarehouseTransferScreen {...props} mode="plant" />;
}
