import React, {useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  Platform,
  Switch,
} from 'react-native';
import Svg, {Path, Circle} from 'react-native-svg';

import {Colors} from '../../constants';

interface Props {
  username: string;
  role?: string | null;
  plant?: string | null;
  warehouseCode?: string | null;
  rfidEnabled?: boolean;
  onRfidToggle?: (enabled: boolean) => void;
  onLogout: () => void;
}

function initialsFromName(value: string) {
  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');
  return initials || 'U';
}

function UserIcon({color = Colors.primary}: {color?: string}) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 21a8 8 0 0 0-16 0"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function ShieldIcon({color = Colors.primary}: {color?: string}) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 12.5l1.8 1.8 3.7-3.8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function BuildingIcon({color = Colors.primary}: {color?: string}) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 21h16M6 21V8l6-4 6 4v13M10 11h.01M14 11h.01M10 15h.01M14 15h.01M10 19h.01M14 19h.01"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function WarehouseIcon({color = Colors.primary}: {color?: string}) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 21V10l9-6 9 6v11M5 21V12h14v9M8 21v-4h8v4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function RfidIcon({color = Colors.white}: {color?: string}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={2.2} fill={color} />
      <Path
        d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M5.4 5.4a9.4 9.4 0 0 0 0 13.2M18.6 5.4a9.4 9.4 0 0 1 0 13.2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function LogoutIcon({color = Colors.danger}: {color?: string}) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M16 17l5-5-5-5M21 12H9"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DetailRow({
  icon,
  label,
  value,
  valueColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLabelWrap}>
        {icon}
        <Text style={styles.detailLabel}>{label}</Text>
      </View>
      <Text
        style={[styles.detailValue, valueColor ? {color: valueColor} : null]}
        numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const DashboardHeader: React.FC<Props> = ({
  username,
  role,
  plant,
  warehouseCode,
  rfidEnabled,
  onRfidToggle,
  onLogout,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const initials = useMemo(() => initialsFromName(username || 'User'), [username]);

  function closeMenu() {
    setShowMenu(false);
  }

  function handleLogout() {
    closeMenu();
    // Defer so the Modal can unmount before navigation reset runs.
    setTimeout(() => {
      try {
        onLogout();
      } catch (error) {
        console.log('Logout failed:', error);
      }
    }, 0);
  }

  const metaLine = [role, warehouseCode].filter(Boolean).join('  ·  ');

  return (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <View style={styles.titleBlock}>
          <Text style={styles.welcome}>Welcome back</Text>
          <Text style={styles.username} numberOfLines={1}>
            {username}
          </Text>
          {metaLine ? (
            <Text style={styles.meta} numberOfLines={1}>
              {metaLine}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.avatarRing, showMenu && styles.avatarRingActive]}
          activeOpacity={0.85}
          onPress={() => setShowMenu(current => !current)}
          accessibilityRole="button"
          accessibilityLabel="Open profile menu">
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
        </TouchableOpacity>
      </View>

      {onRfidToggle ? (
        <View style={styles.rfidBar}>
          <View style={styles.rfidIconWrap}>
            <RfidIcon color={Colors.white} />
          </View>
          <View style={styles.rfidCopy}>
            <Text style={styles.rfidTitle}>RFID</Text>
            <Text style={styles.rfidHint} numberOfLines={1}>
              {rfidEnabled
                ? 'Handheld tag scanning'
                : 'Camera barcode scanning'}
            </Text>
          </View>
          <View
            style={[
              styles.rfidBadge,
              rfidEnabled ? styles.rfidBadgeOn : styles.rfidBadgeOff,
            ]}>
            <Text
              style={[
                styles.rfidState,
                rfidEnabled && styles.rfidStateOn,
              ]}>
              {rfidEnabled ? 'ON' : 'OFF'}
            </Text>
          </View>
          <Switch
            value={Boolean(rfidEnabled)}
            onValueChange={onRfidToggle}
            trackColor={{false: 'rgba(255,255,255,0.28)', true: '#86EFAC'}}
            thumbColor={rfidEnabled ? '#16A34A' : '#F8FAFC'}
            ios_backgroundColor="rgba(255,255,255,0.28)"
            accessibilityLabel="RFID scanning"
            accessibilityRole="switch"
            accessibilityState={{checked: Boolean(rfidEnabled)}}
          />
        </View>
      ) : null}

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} />
          <View style={styles.menuAnchor} pointerEvents="box-none">
            <View style={styles.profileCard}>
              <View style={styles.profileHeader}>
                <View style={styles.profileAvatar}>
                  <Text style={styles.profileAvatarText}>{initials}</Text>
                </View>
                <View style={styles.profileHeaderText}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {username}
                  </Text>
                  {role ? (
                    <Text style={styles.profileRole} numberOfLines={1}>
                      {role}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.detailsBox}>
                <DetailRow
                  icon={<UserIcon />}
                  label="Name:"
                  value={username || '—'}
                />
                <View style={styles.detailDivider} />
                <DetailRow
                  icon={<ShieldIcon />}
                  label="Role:"
                  value={role || 'Operator'}
                />
                {plant ? (
                  <>
                    <View style={styles.detailDivider} />
                    <DetailRow
                      icon={<BuildingIcon />}
                      label="Plant:"
                      value={plant}
                    />
                  </>
                ) : null}
                {warehouseCode ? (
                  <>
                    <View style={styles.detailDivider} />
                    <DetailRow
                      icon={<WarehouseIcon />}
                      label="Mapped WH:"
                      value={warehouseCode}
                      valueColor="#2563EB"
                    />
                  </>
                ) : null}
              </View>

              <TouchableOpacity
                style={styles.signOutButton}
                activeOpacity={0.75}
                onPress={handleLogout}
                accessibilityRole="button"
                accessibilityLabel="Sign Out">
                <LogoutIcon />
                <Text style={styles.signOutText}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default DashboardHeader;

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    zIndex: 10,
  },

  headerContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    minWidth: 0,
  },

  titleBlock: {
    flex: 1,
    paddingRight: 12,
    minWidth: 0,
  },

  welcome: {
    color: '#BBDEFB',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 4,
  },

  username: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.1,
  },

  meta: {
    marginTop: 3,
    color: '#BBDEFB',
    fontSize: 12,
    fontWeight: '600',
  },

  rfidBar: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },

  rfidIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  rfidCopy: {
    flex: 1,
    minWidth: 0,
  },

  rfidTitle: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },

  rfidHint: {
    marginTop: 1,
    color: '#BBDEFB',
    fontSize: 11,
    fontWeight: '500',
  },

  rfidBadge: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },

  rfidBadgeOff: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  rfidBadgeOn: {
    backgroundColor: 'rgba(22, 163, 74, 0.28)',
  },

  rfidState: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  rfidStateOn: {
    color: '#BBF7D0',
  },

  avatarRing: {
    marginTop: -2,
    width: 44,
    height: 44,
    borderRadius: 22,
    padding: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarRingActive: {
    backgroundColor: 'rgba(255,255,255,0.45)',
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },

  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
  },

  menuAnchor: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 64 : 88,
    right: 16,
    left: 16,
    alignItems: 'flex-end',
  },

  profileCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.18,
        shadowRadius: 16,
        shadowOffset: {width: 0, height: 8},
      },
      android: {
        elevation: 14,
      },
    }),
  },

  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },

  profileAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(25, 118, 210, 0.12)',
    borderWidth: 2,
    borderColor: 'rgba(25, 118, 210, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileAvatarText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 16,
  },

  profileHeaderText: {
    flex: 1,
    minWidth: 0,
  },

  profileName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
  },

  profileRole: {
    marginTop: 3,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },

  detailsBox: {
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },

  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },

  detailLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },

  detailLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },

  detailValue: {
    flex: 1,
    textAlign: 'right',
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
  },

  detailDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
  },

  signOutButton: {
    marginTop: 4,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  signOutText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
});
