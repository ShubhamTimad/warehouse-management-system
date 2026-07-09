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
  icon: React.FC<{
    width?: number;
    height?: number;
    color?: string;
    fill?: string;
  }>;
  accentColor: string;
}

export const DASHBOARD_MODULES: DashboardModule[] = [
  {
    id: 'label',
    title: 'Label',
    screen: 'Label',
    icon: LabelIcon,
    accentColor: '#1565C0',
  },
  {
    id: 'putaway',
    title: 'Putaway',
    screen: 'Putaway',
    icon: PutawayIcon,
    accentColor: '#2E7D32',
  },
  {
    id: 'issue',
    title: 'Issue',
    screen: 'Issue',
    icon: IssueIcon,
    accentColor: '#ED6C02',
  },
  {
    id: 'transfer',
    title: 'Transfer',
    screen: 'Transfer',
    icon: TransferIcon,
    accentColor: '#6A1B9A',
  },
  {
    id: 'empty-bin',
    title: 'Empty Bin',
    screen: 'Empty Bin',
    icon: EmptyBinIcon,
    accentColor: '#00838F',
  },
  {
    id: 'physical-inventory',
    title: 'Physical Inventory',
    screen: 'Physical Inventory',
    icon: InventoryIcon,
    accentColor: '#C62828',
  },
];
