import React from 'react';

import WarehouseTransferScreen from './WarehouseTransferScreen';

/** Plant-to-plant dispatch / receive — same API flow as WH transfer for now. */
export default function PlantTransferScreen(props: any) {
  return <WarehouseTransferScreen {...props} />;
}
