import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {Colors} from '../../constants';

interface Props {
  username: string;
  onLogout: () => void;
}

const DashboardHeader: React.FC<Props> = ({username, onLogout}) => {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <View style={styles.header}>
      <View style={styles.headerGlow} />

      <View style={styles.headerContent}>
        <View>
          <Text style={styles.welcome}>Welcome back</Text>
          <Text style={styles.username}>{username}</Text>
        </View>

        <View>
          <TouchableOpacity
            style={styles.avatar}
            activeOpacity={0.85}
            onPress={() => setShowMenu(current => !current)}>
            <Text style={styles.avatarText}>
              {username.charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>

          {showMenu ? (
            <TouchableOpacity style={styles.menu} onPress={onLogout}>
              <Text style={styles.menuText}>Logout</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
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
    overflow: 'hidden',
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

  avatarText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 18,
  },

  menu: {
    position: 'absolute',
    top: 56,
    right: 0,
    width: 124,
    backgroundColor: Colors.white,
    borderRadius: 12,
    elevation: 6,
    paddingVertical: 12,
  },

  menuText: {
    textAlign: 'center',
    color: Colors.danger,
    fontWeight: '700',
  },
});
