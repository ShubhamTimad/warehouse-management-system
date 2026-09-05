import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  Platform,
} from 'react-native';

import {Colors} from '../../constants';

interface Props {
  username: string;
  role?: string | null;
  onLogout: () => void;
}

const DashboardHeader: React.FC<Props> = ({username, role, onLogout}) => {
  const [showMenu, setShowMenu] = useState(false);
  const initial = (username || 'U').trim().charAt(0).toUpperCase() || 'U';

  function closeMenu() {
    setShowMenu(false);
  }

  function handleLogout() {
    closeMenu();
    onLogout();
  }

  return (
    <View style={styles.header}>
      <View style={styles.headerGlow} />

      <View style={styles.headerContent}>
        <View style={styles.titleBlock}>
          <Text style={styles.welcome}>Welcome back</Text>
          <Text style={styles.username}>{username}</Text>
          {role ? <Text style={styles.role}>{role}</Text> : null}
        </View>

        <View style={styles.avatarSection}>
          <TouchableOpacity
            style={[styles.avatar, showMenu && styles.avatarActive]}
            activeOpacity={0.85}
            onPress={() => setShowMenu(current => !current)}>
            <Text style={styles.avatarText}>{initial}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}>
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <View style={styles.menuAnchor}>
            <Pressable style={styles.menu} onPress={handleLogout}>
              <Text style={styles.menuText}>Logout</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

export default DashboardHeader;

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 28,
    zIndex: 10,
  },

  headerGlow: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  titleBlock: {
    flex: 1,
    paddingRight: 12,
  },

  avatarSection: {
    position: 'relative',
    zIndex: 20,
  },

  welcome: {
    color: '#BBDEFB',
    fontSize: 14,
    fontWeight: '500',
  },

  username: {
    color: Colors.white,
    fontSize: 28,
    fontWeight: '700',
    marginTop: 4,
  },

  role: {
    marginTop: 4,
    color: '#BBDEFB',
    fontSize: 13,
    fontWeight: '600',
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarActive: {
    borderColor: Colors.white,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },

  avatarText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 18,
  },

  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },

  menuAnchor: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 72 : 96,
    right: 20,
    alignItems: 'flex-end',
  },

  menu: {
    minWidth: 140,
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    paddingHorizontal: 18,
    ...Platform.select({
      ios: {
        shadowColor: '#0F172A',
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: {width: 0, height: 6},
      },
      android: {
        elevation: 12,
      },
    }),
  },

  menuText: {
    textAlign: 'center',
    color: Colors.danger,
    fontWeight: '700',
    fontSize: 15,
  },
});
