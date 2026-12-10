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
  subtitle?: string;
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
    subtitle: 'Print & Reprint',
    screen: 'Label',
    icon: LabelIcon,
    accentColor: '#1565C0',
  },
  {
    id: 'putaway',
    title: 'Putaway',
    subtitle: 'Received Stock',
    screen: 'Putaway',
    icon: PutawayIcon,
    accentColor: '#2E7D32',
  },
  {
    id: 'transfer',
    title: 'Transfer',
    subtitle: 'Move Stock',
    screen: 'Transfer',
    icon: TransferIcon,
    accentColor: '#6A1B9A',
  },
  {
    id: 'issue',
    title: 'Issue',
    subtitle: 'Issue & Returns',
    screen: 'Issue',
    icon: IssueIcon,
    accentColor: '#ED6C02',
  },
  {
    id: 'empty-bin',
    title: 'Empty Bin',
    subtitle: 'Open Bins',
    screen: 'Empty Bin',
    icon: EmptyBinIcon,
    accentColor: '#00838F',
  },
  {
    id: 'physical-inventory',
    title: 'Physical Inventory',
    subtitle: 'Count Stock',
    screen: 'Physical Inventory',
    icon: InventoryIcon,
    accentColor: '#C62828',
  },
];
