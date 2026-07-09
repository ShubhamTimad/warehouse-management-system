import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {
  Colors,
  Spacing,
} from '../../constants';

interface Props {
  username: string;
  onLogout: () => void;
}

const DashboardHeader: React.FC<Props> = ({
  username,
  onLogout,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <View style={styles.header}>

      <View>
        <Text style={styles.welcome}>
          Welcome
        </Text>

        <Text style={styles.username}>
          {username}
        </Text>
      </View>

      <View>
        <TouchableOpacity
          style={styles.avatar}
          onPress={() =>
            setShowMenu(!showMenu)
          }>

          <Text style={styles.avatarText}>
            {username.charAt(0).toUpperCase()}
          </Text>

        </TouchableOpacity>

        {showMenu && (
          <TouchableOpacity
            style={styles.menu}
            onPress={onLogout}>

            <Text style={styles.menuText}>
              Logout
            </Text>

          </TouchableOpacity>
        )}

      </View>

    </View>
  );
};

export default DashboardHeader;

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingTop: 25,
    paddingBottom: 28,

    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  welcome: {
    color: '#E3F2FD',
    fontSize: 15,
  },

  username: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: '700',
    marginTop: 2,
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,

    backgroundColor: 'rgba(255,255,255,0.20)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 20,
  },

  menu: {
    position: 'absolute',
    top: 60,
    right: 0,

    width: 120,

    backgroundColor: '#FFF',

    borderRadius: 12,

    elevation: 5,

    paddingVertical: 12,
  },

  menuText: {
    textAlign: 'center',
    color: '#D32F2F',
    fontWeight: '700',
  },
});