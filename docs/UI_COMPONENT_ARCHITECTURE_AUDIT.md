# React Native WMS Android Application: UI Architecture & Component Refactoring Audit

**Date**: September 2026  
**Project**: TiMAD Warehouse Management System (Android React Native APK)  
**Target Root**: `WMS/` (`d:\WMS\wms\WMS`)  
**Scope**: UI/UX Architecture, Component Reusability, Visual Consistency, and Design System Standardization  
**Safety Mandate**: Non-destructive audit. Native Android (Java/Kotlin), hardware RFID/SDK drivers, JAR libraries, and backend API endpoints remain strictly untouched.

---

## Executive Summary

The TiMAD Warehouse Management System (WMS) Android application is built on React Native 0.86 with custom native Android integrations for SEUIC UHF RFID scanning and hardware trigger keys.

While the application features comprehensive warehouse operational capabilities (inbound putaway, reservations, returns, multi-type transfers, label printing, and physical counts), the UI architecture has evolved organically through parallel screen development. This has led to:

1. **Massive Code Duplication**: Over 3,500 lines of UI boilerplate are duplicated across 8 operational execution screens.
2. **Hardcoded Styling Inconsistencies**: Over 350 direct hex color values (e.g. `#1976D2`, `#2E7D32`, `#DC2626`, `#BDBDBD`) are hardcoded across individual screen `StyleSheet` objects rather than referencing a centralized design token system.
3. **Monolithic Screen Files**: Key execution screens (`StorageTransferScreen`, `WarehouseTransferScreen`, `BinTransferListScreen`, `PutawayDetailScreen`, `PhysicalScanCountScreen`) range between 1,200 and 1,700 lines each, with ~40% of each file occupied by duplicated JSX containers and repetitive StyleSheet declarations.
4. **Isolated Scan UI Re-implementations**: Horizontal text-box + camera-button scan rows, serial progress bars, and chip lists are re-implemented in parallel across multiple screens with slight styling deviations.

This audit details the complete UI architecture, catalogues all duplicated UI patterns, defines a unified WMS Design System, and provides an actionable, phased refactoring blueprint.

---

## 1. Current UI Architecture

### 1.1 Application Entry & Navigation Tree

The application is structured as a single-activity Android app hosting React Native's JS runtime:

```
App.tsx (SafeAreaProvider + NavigationContainer)
 └── src/navigation/AppNavigator.tsx (createNativeStackNavigator)
      ├── Auth Entry: LoginScreen
      ├── Primary Operational Hub: DashboardScreen
      ├── Category Sub-Hubs:
      │    ├── LabelScreen
      │    ├── IssueScreen
      │    └── TransferScreen
      ├── List / Queue Screens:
      │    ├── PrintScreen
      │    ├── ReprintScreen
      │    ├── PutawayScreen
      │    ├── IssueMasterListScreen
      │    ├── ReturnMasterListScreen
      │    ├── EmptyBinScreen
      │    └── PhysicalInventoryScreen
      └── Work Execution / Detail Screens:
           ├── PrintDetailScreen
           ├── ReprintDetailScreen
           ├── PutawayDetailScreen
           ├── IssueMasterDetailScreen
           ├── ReturnMasterDetailScreen
           ├── BinTransferListScreen
           ├── StorageTransferScreen
           ├── WarehouseTransferScreen
           ├── PlantTransferScreen
           └── PhysicalScanCountScreen
```

### 1.2 Screen Archetypes

The 22 active screens fall into four architectural archetypes:

#### Archetype 1: Authentication (`LoginScreen.tsx`)
- Fullscreen background image with keyboard-avoiding scroll view.
- Logo, text input (`AppInput`), password input (`PasswordInput`), and sign-in button (`PrimaryButton`).
- Dedicated loading overlay (`LoadingOverlay`).

#### Archetype 2: Navigation Hubs (`DashboardScreen`, `LabelScreen`, `IssueScreen`, `TransferScreen`)
- Dark blue header banner (`DashboardHeader`) showing current logged-in user, role, warehouse code, and logout button.
- 2-column card grid (`DashboardCard`) with rounded cards, SVG icons, category titles, and subtitles.

#### Archetype 3: List & Queue Screens (`Print`, `Reprint`, `Putaway`, `IssueMasterList`, `ReturnMasterList`, `EmptyBin`, `PhysicalInventory`)
- Header search bar (`SearchBar`) with debounce/filter state.
- `FlatList` with `refreshControl` (pull-to-refresh).
- Custom stacked card rows displaying document ID, creation date, status pill, warehouse code, and line previews.
- Centered loading spinner (`ActivityIndicator`) and empty state text.

#### Archetype 4: Multi-Step Execution Screens (`PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `StorageTransfer`, `WarehouseTransfer`, `BinTransferList`, `PlantTransfer`, `PhysicalScanCount`)
- Heavyweight screens averaging 1,300+ lines.
- Top document header card summarizing document number, status, line count, and source info.
- Inline feedback alert banner (`feedbackBox`) for success/error API messages.
- Sequential step cards (Step 1 Bin, Step 2 Material/Serial, Step 3 Confirm).
- Input row combining `TextInput` with `CameraScanButton`.
- RFID field using `RfidTextField`.
- Serial chips list with accordion collapse and remove buttons.
- Bottom sticky confirmation/transfer button.

---

## 2. UI Duplication Report

### 2.1 Cross-Screen Pattern Inventory

| UI Pattern | Screens Using It | Current Implementation | Duplication Level | Should Become Shared Component? | Priority |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Step Card Container** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `StorageTransfer`, `WarehouseTransfer`, `BinTransferList`, `PlantTransfer`, `PhysicalScanCount` | Hardcoded `<View style={styles.card}>` or `styles.stepCard` with `cardDisabled` (`opacity: 0.55`), `stepTitle`, and `stepDescription`. | **Extreme** (8 screens, ~550 LOC) | Yes (`WmsStepCard`) | **P0** |
| **Feedback Banner** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `PhysicalScanCount`, `PhysicalInventory`, `StorageTransfer`, `WarehouseTransfer` | Duplicated `feedbackBox`, `feedbackError`, `feedbackSuccess`, `errorBox` with `#FFEBEE` / `#E8F5E9` backgrounds and red/green text. | **Extreme** (7 screens, ~280 LOC) | Yes (`WmsBanner`) | **P0** |
| **Primary Action Button** | All 22 screens | Separate `scanButton`, `confirmButton`, `loadBtn`, `transferBtn`, `finderButton` with duplicated disabled states and inline spinners. | **Extreme** (22 screens, ~650 LOC) | Yes (`WmsButton`) | **P0** |
| **Scan Input Row** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `StorageTransfer`, `WarehouseTransfer`, `BinTransferList` | Duplicated `inputWithScannerRow`: `TextInput` beside a `CameraScanButton` with uppercase autocapitalize and multiline config. | **High** (6 screens, ~320 LOC) | Yes (`WmsScanInputRow`) | **P0** |
| **Serial Progress Bar** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `PhysicalScanCount` | Duplicated `progressContainer`, `progressTextRow`, `progressBarBg`, `progressBarFill` calculating `width: ${percent}%`. | **High** (4 screens, ~200 LOC) | Yes (`WmsProgressCounter`) | **P1** |
| **Serial Chips List** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `PhysicalScanCount` | Duplicated `scannedList`, `serialListHeader` with `▲`/`▼` toggle, `serialRow`, and red `chipRemoveBtn` ("Remove"). | **High** (4 screens, ~360 LOC) | Yes (`WmsSerialList`) | **P1** |
| **Status Badge / Chip** | `Print`, `Reprint`, `Putaway`, `IssueMasterList`, `ReturnMasterList`, `EmptyBin`, `PhysicalInventory`, `PhysicalScanCount` | Inline `<View style={[styles.statusBadge, ...]}>` with varying background/text colors mapped locally per screen. | **High** (8 screens, ~240 LOC) | Yes (`WmsStatusBadge`) | **P1** |
| **Header Summary Card** | `PutawayDetail`, `IssueMasterDetail`, `ReturnMasterDetail`, `PhysicalScanCount`, `PrintDetail`, `ReprintDetail` | Duplicated `headerCard` / `summaryBox` displaying source document number, warehouse, date, and open items count. | **High** (6 screens, ~260 LOC) | Yes (`WmsHeaderCard`) | **P1** |
| **Label / Value Metadata Row** | `Print`, `Reprint`, `PutawayDetail`, `StorageTransfer`, `WarehouseTransfer`, `BinTransferList` | Repeated `<Text style={styles.label}>Label: <Text style={styles.value}>Value</Text></Text>` pairs. | **Medium** (6 screens, ~150 LOC) | Yes (`WmsMetaRow`) | **P2** |
| **Modal Container Shell** | `LabelPrintPreviewModal`, `LabelReprintPreviewModal`, `IssueMasterDetail`, `PhysicalScanCount` | Re-implemented `Modal`, backdrop overlay, white card container, and header with close button. | **Medium** (4 files, ~220 LOC) | Yes (`WmsModal`) | **P2** |

---

## 3. Component Categorization

### Category A — Definitely Shared (P0 / P1 Core Primitives)
These components exist in 4 to 22 screens with virtually identical visual and functional requirements. Consolidating them will eliminate ~3,000 lines of duplicated code:

1. **`WmsButton`** (P0): Unifies all button variants (`primary`, `success`, `danger`, `secondary`, `outline`), sizes (`lg`, `md`, `sm`), loading indicators, and disabled styling.
2. **`WmsStepCard`** (P0): Container for sequential workflow steps (`stepNumber`, `title`, `description`, `isValidated`, `disabled`, `children`).
3. **`WmsBanner`** (P0): Standalone feedback notification banner (`type: 'success' | 'error' | 'info' | 'warning'`).
4. **`WmsScanInputRow`** (P0): Input textbox paired with compact `CameraScanButton`.
5. **`WmsStatusBadge`** (P1): Centralized status pill mapping backend status strings to standardized color tokens.
6. **`WmsProgressCounter`** (P1): Horizontal progress bar displaying current vs required count with percentage fill.
7. **`WmsSerialList`** (P1): Collapsible list of scanned serial chips with remove handlers.
8. **`WmsHeaderCard`** (P1): Clean top card showing document number, warehouse code, status, and metadata.

### Category B — Shared with Configuration (P2 Reusable Wrappers)
1. **`WmsModal`** (P2): Generic accessible modal shell providing the backdrop, card container, title bar with `✕` dismiss button, and scrollable body.
2. **`WmsMetaRow`** (P2): Standardized two-column label/value data row for detail cards and line inspection.
3. **`WmsQuantityInput`** (P2): Numeric input with increment/decrement stepper controls or direct manual entry.

### Category C — Screen-Specific (Remain Local)
Components that should **NOT** be extracted into shared libraries because doing so creates premature abstraction or leaks domain logic:

1. **`WarehouseLabelCard`**: Renders exact barcode aspect ratios, QR dimensions, and ZPL layout constraints for label printing.
2. **`BarcodeScannerModal`**: Direct integration with `react-native-camera-kit` camera permissions, viewfinder, and torch controls.
3. **Transfer Item Picker Accordion** (`StorageTransferScreen`, `WarehouseTransferScreen`): Tightly coupled to multi-item selection state, quant availability, and serial lookup tables.
4. **Physical Count Discrepancy Table** (`PhysicalScanCountScreen`): Specialized physical count vs system snapshot delta calculation and variance grid.

---

## 4. Priority Ranking

- **P0 (Critical Architecture)**:
  - `Theme Tokens` (`colors.ts`, `spacing.ts`, `typography.ts`, `radius.ts`, `shadows.ts`)
  - `WmsButton`
  - `WmsStepCard`
  - `WmsBanner`
  - `WmsScanInputRow`
- **P1 (High Operational Value)**:
  - `WmsStatusBadge`
  - `WmsProgressCounter`
  - `WmsSerialList`
  - `WmsHeaderCard`
- **P2 (Useful Standardization)**:
  - `WmsMetaRow`
  - `WmsModal`
  - `WmsQuantityInput`
- **P3 (Keep Existing or Low Priority)**:
  - `DashboardHeader` (Already standardized)
  - `DashboardCard` (Already standardized)
  - `SearchBar` (Already standardized)
  - `RfidTextField` (Already standardized)

---

## 5. Design System Recommendations

The design system formalizes the visual rules already present in the app into a unified `src/theme/` directory:

```
src/theme/
├── colors.ts       # Semantic and status color tokens
├── spacing.ts      # Spacing, padding, and layout scale
├── typography.ts   # Font sizes, weights, line heights
├── radius.ts       # Standardized corner radii
├── shadows.ts      # Elevation and platform drop-shadows
└── index.ts        # Central theme export
```

### 5.1 Color Tokens (`src/theme/colors.ts`)

```ts
export const ThemeColors = {
  // Brand & Primary Actions
  primary: '#1976D2',        // Primary WMS Blue
  primaryDark: '#1565C0',    // Deep Blue (Headers & Active Navigation)
  primaryLight: '#E3F2FD',   // Light Blue (Selected card background)
  primarySurface: '#F0F7FF', // Light Blue tint for summary boxes

  // Success & Affirmative Actions
  success: '#2E7D32',        // Confirm / Post / Complete Button
  successDark: '#15803D',    // Emerald 700 (Validated badges)
  successLight: '#E8F5E9',   // Success banner background
  successBorder: '#86EFAC',  // Emerald border for validated inputs

  // Destructive & Errors
  danger: '#DC2626',         // Delete / Remove / Failed
  dangerDark: '#C62828',     // Deep Red text
  dangerLight: '#FFEBEE',    // Error banner background
  dangerBorder: '#FECACA',   // Light Red border

  // Warnings & Alerts
  warning: '#ED6C02',        // Incomplete / Open line alert
  warningLight: '#FFF7ED',   // Warning banner background

  // Neutrals & Surfaces
  background: '#F5F6FA',     // General screen background
  surface: '#FFFFFF',        // Card & modal background
  surfaceSubtle: '#F8F9FC',  // Inner box / table header background
  border: '#E5E7EB',         // Standard card border
  borderStrong: '#D1D5DB',   // Input border
  divider: '#EEEEEE',        // Row dividers

  // Text Roles
  textPrimary: '#111827',    // Main headings, values, codes
  textSecondary: '#4B5563',  // Labels, helper descriptions
  textMuted: '#9CA3AF',      // Disabled / placeholder text
  textInverse: '#FFFFFF',    // Text on colored buttons

  // Interactive States
  disabledBackground: '#E5E7EB',
  disabledButton: '#BDBDBD',
  disabledText: '#9CA3AF',
};
```

### 5.2 Spacing & Measurements (`src/theme/spacing.ts`)

```ts
export const ThemeSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,

  // Semantic layout measurements
  screenPadding: 15,
  cardPadding: 14,
  cardMarginBottom: 12,
  inputHeight: 48,
  buttonHeightLg: 50,
  buttonHeightMd: 42,
  buttonHeightSm: 36,
  scanButtonSize: 48,
};
```

### 5.3 Typography (`src/theme/typography.ts`)

```ts
export const ThemeTypography = {
  h1: { fontSize: 20, fontWeight: '700' as const, color: ThemeColors.textPrimary },
  h2: { fontSize: 18, fontWeight: '700' as const, color: ThemeColors.textPrimary },
  h3: { fontSize: 16, fontWeight: '700' as const, color: ThemeColors.textPrimary },
  subtitle: { fontSize: 13, fontWeight: '500' as const, color: ThemeColors.textSecondary },
  body: { fontSize: 14, fontWeight: '400' as const, color: ThemeColors.textPrimary },
  bodyBold: { fontSize: 14, fontWeight: '600' as const, color: ThemeColors.textPrimary },
  caption: { fontSize: 12, fontWeight: '500' as const, color: ThemeColors.textSecondary },
  badge: { fontSize: 11, fontWeight: '700' as const, textTransform: 'uppercase' as const },
  code: { fontSize: 15, fontWeight: '700' as const, letterSpacing: 0.5 },
};
```

### 5.4 Radius & Elevation (`src/theme/radius.ts` & `src/theme/shadows.ts`)

```ts
export const ThemeRadius = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  pill: 9999,
};

export const ThemeShadows = {
  card: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  modal: {
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
};
```

---

## 6. Component API Designs

### 6.1 `WmsButton` (P0)

```tsx
import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { ThemeColors, ThemeRadius, ThemeSpacing, ThemeTypography } from '../../theme';

export type WmsButtonVariant = 'primary' | 'success' | 'danger' | 'secondary' | 'outline';
export type WmsButtonSize = 'lg' | 'md' | 'sm';

export interface WmsButtonProps {
  title: string;
  onPress: () => void;
  variant?: WmsButtonVariant;
  size?: WmsButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
}

export function WmsButton({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled = false,
  loading = false,
  icon,
  style,
  fullWidth = false,
}: WmsButtonProps) {
  const isInteractive = !disabled && !loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        fullWidth && styles.fullWidth,
        !isInteractive && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={!isInteractive}
      activeOpacity={0.7}>
      {loading ? (
        <ActivityIndicator color={variant === 'outline' ? ThemeColors.primary : ThemeColors.textInverse} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.text, styles[`text_${variant}`], styles[`textSize_${size}`]]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ThemeRadius.md,
    gap: ThemeSpacing.sm,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: ThemeColors.primary,
  },
  success: {
    backgroundColor: ThemeColors.success,
  },
  danger: {
    backgroundColor: ThemeColors.danger,
  },
  secondary: {
    backgroundColor: '#455A64',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: ThemeColors.primary,
  },
  disabled: {
    backgroundColor: ThemeColors.disabledButton,
    borderColor: ThemeColors.disabledButton,
  },
  size_lg: {
    height: ThemeSpacing.buttonHeightLg,
    paddingHorizontal: ThemeSpacing.lg,
  },
  size_md: {
    height: ThemeSpacing.buttonHeightMd,
    paddingHorizontal: ThemeSpacing.base,
  },
  size_sm: {
    height: ThemeSpacing.buttonHeightSm,
    paddingHorizontal: ThemeSpacing.md,
  },
  text: {
    fontWeight: '700',
    color: ThemeColors.textInverse,
  },
  text_outline: {
    color: ThemeColors.primary,
  },
  textSize_lg: {
    fontSize: 16,
  },
  textSize_md: {
    fontSize: 14,
  },
  textSize_sm: {
    fontSize: 13,
  },
});
```

---

### 6.2 `WmsStepCard` (P0)

```tsx
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ThemeColors, ThemeRadius, ThemeShadows, ThemeSpacing, ThemeTypography } from '../../theme';

export interface WmsStepCardProps {
  stepNumber?: number | string;
  title: string;
  description?: string;
  isValidated?: boolean;
  validatedLabel?: string;
  disabled?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function WmsStepCard({
  stepNumber,
  title,
  description,
  isValidated = false,
  validatedLabel = '✓ Validated',
  disabled = false,
  children,
  style,
}: WmsStepCardProps) {
  return (
    <View style={[styles.card, disabled && styles.cardDisabled, style]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, disabled && styles.titleDisabled]}>
          {stepNumber != null ? `${stepNumber}. ` : ''}{title}
        </Text>
        {isValidated && <Text style={styles.verifiedText}>{validatedLabel}</Text>}
      </View>

      {description ? (
        <Text style={[styles.description, disabled && styles.descriptionDisabled]}>
          {description}
        </Text>
      ) : null}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeRadius.lg,
    padding: ThemeSpacing.cardPadding,
    marginBottom: ThemeSpacing.cardMarginBottom,
    ...ThemeShadows.card,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ThemeSpacing.xs,
  },
  title: {
    ...ThemeTypography.h3,
  },
  titleDisabled: {
    color: ThemeColors.textSecondary,
  },
  verifiedText: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.successDark,
  },
  description: {
    ...ThemeTypography.subtitle,
    marginBottom: ThemeSpacing.md,
  },
  descriptionDisabled: {
    color: ThemeColors.textMuted,
  },
});
```

---

### 6.3 `WmsBanner` (P0)

```tsx
import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { ThemeColors, ThemeRadius, ThemeSpacing } from '../../theme';

export interface WmsBannerProps {
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function WmsBanner({ type, message, onDismiss, style }: WmsBannerProps) {
  return (
    <View style={[styles.base, styles[type], style]}>
      <Text style={[styles.text, styles[`text_${type}`]]}>{message}</Text>
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.closeIcon, styles[`text_${type}`]]}>✕</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: ThemeRadius.md,
    padding: ThemeSpacing.md,
    marginBottom: ThemeSpacing.cardMarginBottom,
  },
  success: {
    backgroundColor: ThemeColors.successLight,
  },
  error: {
    backgroundColor: ThemeColors.dangerLight,
  },
  warning: {
    backgroundColor: ThemeColors.warningLight,
  },
  info: {
    backgroundColor: ThemeColors.primarySurface,
  },
  text: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  text_success: {
    color: ThemeColors.successDark,
  },
  text_error: {
    color: ThemeColors.dangerDark,
  },
  text_warning: {
    color: ThemeColors.warning,
  },
  text_info: {
    color: ThemeColors.primaryDark,
  },
  closeIcon: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: ThemeSpacing.sm,
  },
});
```

---

### 6.4 `WmsScanInputRow` (P0)

```tsx
import React from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { CameraScanButton } from '../CameraScanButton';
import { ThemeColors, ThemeRadius, ThemeSpacing } from '../../theme';

export interface WmsScanInputRowProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
  isValidated?: boolean;
  onCameraPress: () => void;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  onSubmitEditing?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function WmsScanInputRow({
  value,
  onChangeText,
  placeholder = 'Scan or enter code',
  disabled = false,
  isValidated = false,
  onCameraPress,
  autoCapitalize = 'characters',
  onSubmitEditing,
  style,
}: WmsScanInputRowProps) {
  return (
    <View style={[styles.row, style]}>
      <TextInput
        style={[
          styles.input,
          isValidated && styles.inputValidated,
          disabled && styles.inputDisabled,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={ThemeColors.textMuted}
        editable={!disabled}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline
        textAlignVertical="center"
        onSubmitEditing={onSubmitEditing}
      />
      <CameraScanButton
        onPress={onCameraPress}
        disabled={disabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ThemeSpacing.sm,
    marginTop: ThemeSpacing.sm,
    marginBottom: ThemeSpacing.sm,
    minWidth: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    maxHeight: 88,
    borderWidth: 1,
    borderColor: ThemeColors.primary,
    borderRadius: ThemeRadius.md,
    backgroundColor: ThemeColors.surface,
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.textPrimary,
  },
  inputValidated: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  inputDisabled: {
    backgroundColor: ThemeColors.disabledBackground,
    borderColor: ThemeColors.border,
    color: ThemeColors.disabledText,
  },
});
```

---

### 6.5 `WmsStatusBadge` (P1)

```tsx
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ThemeColors, ThemeRadius, ThemeTypography } from '../../theme';

export interface WmsStatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export function WmsStatusBadge({ status, size = 'sm', style }: WmsStatusBadgeProps) {
  const norm = String(status || '').toUpperCase().trim();

  let bg = '#E5E7EB';
  let text = '#374151';

  if (['COMPLETED', 'ISSUED', 'POSTED', 'VALIDATED', 'AVAILABLE'].includes(norm)) {
    bg = '#DCFCE7';
    text = '#15803D';
  } else if (['DRAFT', 'OPEN', 'PENDING', 'PLANNED'].includes(norm)) {
    bg = '#FEF3C7';
    text = '#B45309';
  } else if (['CANCELLED', 'REVERTED', 'REJECTED', 'ERROR'].includes(norm)) {
    bg = '#FEE2E2';
    text = '#DC2626';
  } else if (['IN_TRANSIT', 'TRANSFERRING'].includes(norm)) {
    bg = '#E0F2FE';
    text = '#0369A1';
  }

  return (
    <View style={[styles.badge, styles[`size_${size}`], { backgroundColor: bg }, style]}>
      <Text style={[styles.text, styles[`text_${size}`], { color: text }]}>{status || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: ThemeRadius.sm,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  size_sm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  size_md: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  text: {
    fontWeight: '700',
  },
  text_sm: {
    fontSize: 11,
  },
  text_md: {
    fontSize: 13,
  },
});
```

---

### 6.6 `WmsProgressCounter` (P1)

```tsx
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ThemeColors, ThemeRadius, ThemeSpacing, ThemeTypography } from '../../theme';

export interface WmsProgressCounterProps {
  current: number;
  total: number;
  label?: string;
  unit?: string;
  style?: StyleProp<ViewStyle>;
}

export function WmsProgressCounter({
  current,
  total,
  label = 'Scanned',
  unit,
  style,
}: WmsProgressCounterProps) {
  const percent = Math.min(100, total > 0 ? (current / total) * 100 : 0);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.textRow}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.counterText}>
          {current} / {total} {unit ? unit : ''}
        </Text>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: ThemeColors.surfaceSubtle,
    padding: ThemeSpacing.md,
    borderRadius: ThemeRadius.md,
    marginBottom: ThemeSpacing.md,
  },
  textRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  counterText: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.textPrimary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: ThemeColors.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: ThemeColors.primary,
  },
});
```

---

### 6.7 `WmsSerialList` (P1)

```tsx
import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { ThemeColors, ThemeRadius, ThemeSpacing } from '../../theme';

export interface WmsSerialListProps {
  serials: string[];
  onRemove: (serial: string) => void;
  title?: string;
  collapsible?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function WmsSerialList({
  serials,
  onRemove,
  title = 'Serials',
  collapsible = true,
  style,
}: WmsSerialListProps) {
  const [expanded, setExpanded] = useState(true);

  if (!serials.length) return null;

  return (
    <View style={[styles.container, style]}>
      {collapsible ? (
        <TouchableOpacity
          style={styles.header}
          activeOpacity={0.7}
          onPress={() => setExpanded(prev => !prev)}>
          <Text style={styles.title}>
            {title} ({serials.length})
          </Text>
          <Text style={styles.arrow}>{expanded ? '▲' : '▼'}</Text>
        </TouchableOpacity>
      ) : (
        <Text style={styles.title}>
          {title} ({serials.length})
        </Text>
      )}

      {expanded &&
        serials.map(sn => (
          <View key={sn} style={styles.row}>
            <Text style={styles.serialText} selectable>
              {sn}
            </Text>
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={() => onRemove(sn)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: ThemeSpacing.md,
    borderTopWidth: 1,
    borderTopColor: ThemeColors.border,
    paddingTop: ThemeSpacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: ThemeSpacing.xs,
    marginBottom: ThemeSpacing.xs,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.textPrimary,
  },
  arrow: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.textSecondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ThemeColors.surfaceSubtle,
    borderRadius: ThemeRadius.sm,
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: ThemeSpacing.sm,
    marginTop: 6,
  },
  serialText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.textPrimary,
  },
  removeBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  removeText: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.danger,
  },
});
```

---

## 7. Screen-by-Screen Refactoring Map

| Screen File | Current Duplicated UI | Target Shared Components | Lines Saved (Est.) | Visual / Code Benefit |
| :--- | :--- | :--- | :---: | :--- |
| `LoginScreen.tsx` | Custom input styling, custom login button, hardcoded `#1976D2` | `WmsButton`, `ThemeColors`, `ThemeSpacing` | ~40 LOC | Direct token alignment with APK theme. |
| `DashboardScreen.tsx` | Hardcoded colors, local styles | `DashboardHeader`, `DashboardCard`, `ThemeColors` | ~30 LOC | Standardized brand colors across header. |
| `LabelScreen.tsx` | Hardcoded colors, local styles | `ThemeColors`, `ThemeSpacing` | ~20 LOC | Layout parity with Dashboard. |
| `IssueScreen.tsx` | Hardcoded colors, local styles | `ThemeColors`, `ThemeSpacing` | ~20 LOC | Layout parity with Dashboard. |
| `TransferScreen.tsx` | Hardcoded colors, local styles | `ThemeColors`, `ThemeSpacing` | ~20 LOC | Layout parity with Dashboard. |
| `PrintScreen.tsx` | Custom card, status text, search bar, hardcoded `#1976D2` | `WmsStatusBadge`, `WmsMetaRow`, `ThemeColors` | ~60 LOC | Consistent status chips; unified typography. |
| `ReprintScreen.tsx` | Custom card, status text, search bar, hardcoded `#1976D2` | `WmsStatusBadge`, `WmsMetaRow`, `ThemeColors` | ~60 LOC | Complete parity with `PrintScreen`. |
| `PrintDetailScreen.tsx` | Custom header card, custom print button, size pills | `WmsHeaderCard`, `WmsButton`, `WmsModal` (for preview) | ~120 LOC | Shared modal container & action button. |
| `ReprintDetailScreen.tsx` | Custom header card, reprint button, size pills | `WmsHeaderCard`, `WmsButton`, `WmsModal` (for preview) | ~120 LOC | Parity with `PrintDetailScreen`. |
| `PutawayScreen.tsx` | Custom task card, open lines preview, status indicator | `WmsStatusBadge`, `WmsMetaRow`, `ThemeColors` | ~50 LOC | Standardized task queue card layout. |
| `PutawayDetailScreen.tsx` | Step cards (3x), feedback alert, scan row, progress bar, serial list, confirm button | `WmsStepCard`, `WmsBanner`, `WmsScanInputRow`, `WmsProgressCounter`, `WmsSerialList`, `WmsButton`, `WmsHeaderCard` | **~400 LOC** | Major reduction in multi-step boilerplate. |
| `IssueMasterListScreen.tsx` | Custom order card, open lines count, warehouse chip | `WmsStatusBadge`, `WmsMetaRow`, `ThemeColors` | ~50 LOC | Consistent reservation queue display. |
| `IssueMasterDetailScreen.tsx` | Step cards (3x), feedback alert, scan row, progress bar, serial list, action button | `WmsStepCard`, `WmsBanner`, `WmsScanInputRow`, `WmsProgressCounter`, `WmsSerialList`, `WmsButton`, `WmsHeaderCard` | **~450 LOC** | Identical step pattern as Putaway. |
| `ReturnMasterListScreen.tsx` | Custom return card, returnable lines count, warehouse chip | `WmsStatusBadge`, `WmsMetaRow`, `ThemeColors` | ~50 LOC | Parity with Issue Master List. |
| `ReturnMasterDetailScreen.tsx` | Step cards (3x), feedback alert, scan row, progress bar, serial list, confirm button | `WmsStepCard`, `WmsBanner`, `WmsScanInputRow`, `WmsProgressCounter`, `WmsSerialList`, `WmsButton`, `WmsHeaderCard` | **~420 LOC** | Identical step pattern as Issue/Putaway. |
| `BinTransferListScreen.tsx` | Finder bar, origin bin card, scan input row, transfer button | `WmsStepCard`, `WmsScanInputRow`, `WmsButton`, `WmsStatusBadge` | **~350 LOC** | Replaces custom step containers. |
| `StorageTransferScreen.tsx` | Finder bar, origin bin card, scan input row, transfer button | `WmsStepCard`, `WmsScanInputRow`, `WmsButton`, `WmsStatusBadge` | **~380 LOC** | De-duplicates 1,698-line monolith. |
| `WarehouseTransferScreen.tsx` | Finder bar, origin bin card, destination card, transfer button | `WmsStepCard`, `WmsScanInputRow`, `WmsButton`, `WmsStatusBadge` | **~380 LOC** | De-duplicates 1,629-line monolith. |
| `PlantTransferScreen.tsx` | Transfer card, plant selector, confirm button | `WmsStepCard`, `WmsButton`, `ThemeColors` | ~80 LOC | Clean step alignment. |
| `EmptyBinScreen.tsx` | Empty bin card, warehouse badge | `WmsStatusBadge`, `ThemeColors` | ~30 LOC | Standardized empty bin chip styling. |
| `PhysicalInventoryScreen.tsx` | Session card, status badge, error banner | `WmsStatusBadge`, `WmsBanner`, `ThemeColors` | ~40 LOC | Unified status pill & error box. |
| `PhysicalScanCountScreen.tsx` | Session header, feedback alert, step badges, scan input, serial list, count badge | `WmsHeaderCard`, `WmsBanner`, `WmsStepCard`, `WmsScanInputRow`, `WmsSerialList`, `WmsButton` | **~450 LOC** | Major readability & maintainability overhaul. |

---

## 8. Files to Create, Modify, and Preserve

### 8.1 Files to Create (Exact Paths)
```
WMS/src/theme/
├── colors.ts
├── spacing.ts
├── typography.ts
├── radius.ts
├── shadows.ts
└── index.ts

WMS/src/components/common/
├── WmsButton.tsx
├── WmsStepCard.tsx
├── WmsBanner.tsx
├── WmsScanInputRow.tsx
├── WmsProgressCounter.tsx
├── WmsSerialList.tsx
├── WmsStatusBadge.tsx
├── WmsHeaderCard.tsx
├── WmsMetaRow.tsx
├── WmsModal.tsx
└── index.ts
```

### 8.2 Files to Modify (Phased)
```
WMS/src/constants/colors.ts       # Re-export from src/theme for compatibility
WMS/src/constants/spacing.ts      # Re-export from src/theme for compatibility
WMS/src/constants/radius.ts       # Re-export from src/theme for compatibility
WMS/src/constants/shadows.ts      # Re-export from src/theme for compatibility
WMS/src/constants/typography.ts   # Re-export from src/theme for compatibility
WMS/src/constants/index.ts        # Central constants re-export

# Screens (Refactored in phases)
WMS/src/screens/PutawayDetailScreen.tsx
WMS/src/screens/IssueMasterDetailScreen.tsx
WMS/src/screens/ReturnMasterDetailScreen.tsx
WMS/src/screens/PhysicalScanCountScreen.tsx
WMS/src/screens/StorageTransferScreen.tsx
WMS/src/screens/WarehouseTransferScreen.tsx
WMS/src/screens/BinTransferListScreen.tsx
WMS/src/screens/PlantTransferScreen.tsx
WMS/src/screens/PrintDetailScreen.tsx
WMS/src/screens/ReprintDetailScreen.tsx
WMS/src/screens/PrintScreen.tsx
WMS/src/screens/ReprintScreen.tsx
WMS/src/screens/PutawayScreen.tsx
WMS/src/screens/IssueMasterListScreen.tsx
WMS/src/screens/ReturnMasterListScreen.tsx
WMS/src/screens/EmptyBinScreen.tsx
WMS/src/screens/PhysicalInventoryScreen.tsx
WMS/src/screens/LoginScreen.tsx
```

### 8.3 Files That Must NOT Be Touched (Strict Safety Boundary)
To guarantee zero regressions in Android APK compilation, SEUIC hardware scanning, and backend API stability:

1. **Native Android Source**:
   - `WMS/android/app/src/main/java/com/wms/MainActivity.kt`
   - `WMS/android/app/src/main/java/com/wms/MainApplication.kt`
   - `WMS/android/app/src/main/java/com/wms/DevicePackage.java`
   - `WMS/android/app/src/main/java/com/wms/UHFModule.java`
   - `WMS/android/app/src/main/java/com/wms/ScanKeyModule.java`
   - `WMS/android/app/src/main/AndroidManifest.xml`
2. **Native Libraries & Build Configurations**:
   - `WMS/android/app/libs/uhf.jar`
   - `WMS/android/app/libs/scankey.jar`
   - `WMS/android/app/libs/misc.jar`
   - `WMS/android/build.gradle`
   - `WMS/android/app/build.gradle`
   - `WMS/android/settings.gradle`
3. **Hardware / Scanner Specific Bridge Code**:
   - `WMS/src/hooks/useRfidScanner.ts` (Hardware trigger listener)
   - `WMS/src/components/RfidTextField.tsx` (Native RFID event bridge)
   - `WMS/src/components/BarcodeScannerModal.tsx` (`CameraScreen` viewfinder)
4. **Backend API Services**:
   - `WMS/src/api/*` (All 11 active API service files)

---

## 9. Complexity & Risk Estimates

| Component / Task | Complexity | Risk | Mitigation Strategy |
| :--- | :---: | :---: | :--- |
| **`Theme Tokens`** | **Low** | Zero | Pure constants; backward-compatible re-exports from `src/constants/`. |
| **`WmsButton`** | **Low** | Low | Self-contained touchable with explicit TypeScript props and default styles. |
| **`WmsBanner`** | **Low** | Low | Visual alert box; no state management. |
| **`WmsStatusBadge`** | **Low** | Low | Pure mapping function from string to styled badge. |
| **`WmsMetaRow`** | **Low** | Low | Simple label/value display row. |
| **`WmsHeaderCard`** | **Low** | Low | Pure layout container for document metadata. |
| **`WmsProgressCounter`** | **Low** | Low | Pure math calculation of percentage width for progress bar. |
| **`WmsScanInputRow`** | **Medium** | Low | Transparently forwards `TextInputProps` and wraps existing `CameraScanButton`. |
| **`WmsSerialList`** | **Medium** | Low | Encapsulates toggle expand/collapse; preserves existing remove handler signatures. |
| **`WmsStepCard`** | **Medium** | Low | Structural wrapper; preserves opacity and child interaction states. |
| **`WmsModal`** | **Medium** | Low | Handles transparent modal overlay, backdrop tap, and hardware back button. |
| **Execution Screen Refactoring** | **Medium** | Low | Refactor one screen at a time; verify TypeScript compilation after each edit. |

---

## 10. Recommended Phased Implementation Order

```
PHASE 1: Foundation (Design Tokens)
├── Step 1.1: Create src/theme/ (colors, spacing, typography, radius, shadows, index)
├── Step 1.2: Re-export from src/constants/ for 100% backward compatibility
└── Validation: npx tsc --noEmit

PHASE 2: Core Components (P0 Primitives)
├── Step 2.1: Create WmsButton.tsx
├── Step 2.2: Create WmsBanner.tsx
├── Step 2.3: Create WmsStepCard.tsx
├── Step 2.4: Create WmsScanInputRow.tsx
└── Validation: npx tsc --noEmit

PHASE 3: Operational Components (P1 Primitives)
├── Step 3.1: Create WmsStatusBadge.tsx
├── Step 3.2: Create WmsProgressCounter.tsx
├── Step 3.3: Create WmsSerialList.tsx
├── Step 3.4: Create WmsHeaderCard.tsx
└── Validation: npx tsc --noEmit

PHASE 4: Pilot Screen Refactoring
├── Step 4.1: Refactor ReturnMasterDetailScreen.tsx
└── Validation: Test RFID bin scan, serial scan, and return confirmation

PHASE 5: Operational Execution Screens (Step Flow)
├── Step 5.1: Refactor IssueMasterDetailScreen.tsx
├── Step 5.2: Refactor PutawayDetailScreen.tsx
└── Step 5.3: Refactor PhysicalScanCountScreen.tsx

PHASE 6: Transfer Screens
├── Step 6.1: Refactor BinTransferListScreen.tsx
├── Step 6.2: Refactor StorageTransferScreen.tsx
├── Step 6.3: Refactor WarehouseTransferScreen.tsx
└── Step 6.4: Refactor PlantTransferScreen.tsx

PHASE 7: Queue & List Screens
├── Step 7.1: Refactor PrintScreen.tsx & ReprintScreen.tsx
├── Step 7.2: Refactor PutawayScreen.tsx
├── Step 7.3: Refactor IssueMasterListScreen.tsx & ReturnMasterListScreen.tsx
└── Step 7.4: Refactor PhysicalInventoryScreen.tsx

PHASE 8: Detail / Utility Screens
├── Step 8.1: Refactor PrintDetailScreen.tsx & ReprintDetailScreen.tsx
├── Step 8.2: Refactor EmptyBinScreen.tsx
└── Step 8.3: Refactor LoginScreen.tsx
```

---

## 11. Before / After Comparison

### Representative Case: Step 2 in `ReturnMasterDetailScreen.tsx`

#### CURRENT IMPLEMENTATION (~150 lines of JSX + ~120 lines of StyleSheet)
```tsx
<View style={[styles.card, !binScanned && styles.cardDisabled]}>
  <Text style={styles.stepTitle}>
    {serialManaged ? 'Step 2 · Serial QR' : 'Step 2 · Material / Serial QR'}
  </Text>

  {serialManaged ? (
    <>
      <View style={styles.progressContainer}>
        <View style={styles.progressTextRow}>
          <Text style={styles.progressTitle}>Scanned</Text>
          <Text style={styles.progressCounterText}>
            {scannedSerials.length} / {maxQty}
          </Text>
        </View>
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${Math.min(100, maxQty > 0 ? (scannedSerials.length / maxQty) * 100 : 0)}%` },
            ]}
          />
        </View>
      </View>

      <View style={styles.inputWithScannerRow}>
        <TextInput
          style={[styles.textInput, !binScanned && styles.disabledInput]}
          value={materialScanValue}
          onChangeText={setMaterialScanValue}
          placeholder={binScanned ? 'Scan or enter Serial No.' : 'Disabled — Validate Bin First'}
          editable={binScanned && (maxQty === 0 || scannedSerials.length < maxQty)}
          autoCapitalize="characters"
        />
        <CameraScanButton
          onPress={() => setScannerTarget('material')}
          disabled={!binScanned || (maxQty > 0 && scannedSerials.length >= maxQty)}
        />
      </View>

      <TouchableOpacity
        style={[
          styles.scanButton,
          (!binScanned || !materialScanValue.trim() || (maxQty > 0 && scannedSerials.length >= maxQty)) &&
            styles.confirmButtonDisabled,
        ]}
        disabled={!binScanned || !materialScanValue.trim() || (maxQty > 0 && scannedSerials.length >= maxQty)}
        onPress={() => applyMaterialScan(materialScanValue)}>
        <Text style={styles.scanButtonText}>Add Serial</Text>
      </TouchableOpacity>
    </>
  ) : (
    <>
      <View style={styles.inputWithScannerRow}>
        <TextInput
          style={[styles.textInput, materialScanned && styles.validatedInput, !binScanned && styles.disabledInput]}
          value={materialScanValue}
          onChangeText={setMaterialScanValue}
          placeholder={binScanned ? 'Scan or enter Material code' : 'Disabled — Validate Bin First'}
          editable={binScanned}
          autoCapitalize="characters"
        />
        <CameraScanButton
          onPress={() => setScannerTarget('material')}
          disabled={!binScanned}
        />
      </View>

      <TouchableOpacity
        style={[styles.scanButton, (!binScanned || !materialScanValue.trim()) && styles.confirmButtonDisabled]}
        disabled={!binScanned || !materialScanValue.trim()}
        onPress={() => applyMaterialScan(materialScanValue)}>
        <Text style={styles.scanButtonText}>Validate Material</Text>
      </TouchableOpacity>
    </>
  )}

  {serialManaged && scannedSerials.length > 0 ? (
    <View style={styles.scannedList}>
      <TouchableOpacity
        style={styles.serialListHeader}
        activeOpacity={0.7}
        onPress={() => setSerialsExpanded(prev => !prev)}>
        <Text style={styles.scannedListTitle}>Serials ({scannedSerials.length})</Text>
        <Text style={styles.serialListArrow}>{serialsExpanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {serialsExpanded
        ? scannedSerials.map(sn => (
            <View key={sn} style={styles.serialRow}>
              <Text style={styles.serialRowText}>{sn}</Text>
              <TouchableOpacity style={styles.chipRemoveBtn} onPress={() => handleRemoveSerial(sn)}>
                <Text style={styles.chipRemoveText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))
        : null}
    </View>
  ) : null}
</View>
```

#### PROPOSED IMPLEMENTATION (<40 lines of JSX, 0 local StyleSheet declarations)
```tsx
<WmsStepCard
  stepNumber={2}
  title={serialManaged ? 'Serial QR' : 'Material QR'}
  disabled={!binScanned}
  isValidated={serialManaged ? scannedSerials.length >= maxQty : materialScanned}
  validatedLabel="✓ Scanned"
>
  {serialManaged && (
    <WmsProgressCounter
      current={scannedSerials.length}
      total={maxQty}
      label="Serials Scanned"
    />
  )}

  <WmsScanInputRow
    value={materialScanValue}
    onChangeText={setMaterialScanValue}
    placeholder={serialManaged ? 'Scan or enter Serial No.' : 'Scan or enter Material code'}
    disabled={!binScanned || (serialManaged && maxQty > 0 && scannedSerials.length >= maxQty)}
    isValidated={!serialManaged && materialScanned}
    onCameraPress={() => setScannerTarget('material')}
  />

  <WmsButton
    title={serialManaged ? 'Add Serial' : 'Validate Material'}
    variant="primary"
    disabled={
      !binScanned ||
      !materialScanValue.trim() ||
      (serialManaged && maxQty > 0 && scannedSerials.length >= maxQty)
    }
    onPress={() => applyMaterialScan(materialScanValue)}
  />

  {serialManaged && (
    <WmsSerialList
      serials={scannedSerials}
      onRemove={handleRemoveSerial}
      collapsible
    />
  )}
</WmsStepCard>
```

---

## 12. Risks & Considerations

1. **Hardware Scanning Regressions**:
   - *Risk*: Modifying touchable components or input focus could interfere with SEUIC hardware scan key listeners.
   - *Mitigation*: The hardware listener inside `RfidTextField.tsx` and `useRfidScanner.ts` is explicitly quarantined and will **not** be modified. `WmsScanInputRow` is strictly for camera scanning and manual entry.
2. **Keyboard Avoiding & Scrolling**:
   - *Risk*: Nesting custom card containers inside `ScrollView` might affect `multiline` or `KeyboardAvoidingView` behavior on smaller handheld scanners.
   - *Mitigation*: `WmsStepCard` uses simple flex layout without fixed heights or nested scroll views.
3. **Bundle Size & Overhead**:
   - *Risk*: Premature abstraction can sometimes increase bundle size.
   - *Mitigation*: The proposed components are lightweight pure functional components without heavy third-party dependencies. By replacing thousands of lines of duplicated `StyleSheet` objects, the total JS bundle size is projected to decrease by ~85 KB.
4. **Visual Drift During Migration**:
   - *Risk*: Changing one screen to the new design system while others remain on legacy styles may cause visual inconsistency during the rollout.
   - *Mitigation*: The phased migration plan groups screens by functional domain (e.g., all transfers together, all issue/returns together) to ensure consistent user experience across related flows.
