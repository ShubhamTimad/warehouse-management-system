import React from 'react';

import LabelIcon from '../assets/icons/pricetag-outline.svg';
import PutawayIcon from '../assets/icons/cube-outline.svg';
import IssueIcon from '../assets/icons/documents-outline.svg';
import TransferIcon from '../assets/icons/swap-horizontal-outline.svg';
import EmptyBinIcon from '../assets/icons/archive-outline.svg';
import InventoryIcon from '../assets/icons/clipboard-outline.svg';

export interface DashboardModule {
  id: string;
  title: string;
  screen: string;
  icon: React.FC<any>;
}

export const DASHBOARD_MODULES: DashboardModule[] = [
  {
    id: 'label',
    title: 'Label',
    screen: 'Label',
    icon: LabelIcon,
  },
  {
    id: 'putaway',
    title: 'Putaway',
    screen: 'Putaway',
    icon: PutawayIcon,
  },
  {
    id: 'issue',
    title: 'Issue',
    screen: 'Issue',
    icon: IssueIcon,
  },
  {
    id: 'transfer',
    title: 'Transfer',
    screen: 'Transfer',
    icon: TransferIcon,
  },
  {
    id: 'empty-bin',
    title: 'Empty Bin',
    screen: 'Empty Bin',
    icon: EmptyBinIcon,
  },
  {
    id: 'physical-inventory',
    title: 'Physical Inventory',
    screen: 'Physical Inventory',
    icon: InventoryIcon,
  },
];