import React, {useLayoutEffect, useState} from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

import DashboardCard from '../components/common/DashboardCard';
import {
  DASHBOARD_MODULES,
  Colors,
  Spacing,
} from '../constants';

export default function DashboardScreen({navigation}: any) {
  const [showMenu, setShowMenu] = useState(false);

  // Replace with logged-in username later
  const username = 'Admin';

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  return (
    <View style={styles.container}>

      {/* Header */}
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
            activeOpacity={0.8}
            onPress={() => setShowMenu(!showMenu)}>

            <Text style={styles.avatarText}>
              {username.charAt(0).toUpperCase()}
            </Text>

          </TouchableOpacity>

          {showMenu && (
            <TouchableOpacity
              style={styles.logoutMenu}
              onPress={() => navigation.replace('Login')}>

              <Text style={styles.logoutText}>
                Logout
              </Text>

            </TouchableOpacity>
          )}
        </View>

      </View>

      {/* White Content */}
      <View style={styles.content}>

        <Text style={styles.sectionTitle}>
          Warehouse Modules
        </Text>

        <FlatList
          data={DASHBOARD_MODULES}
          keyExtractor={item => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          renderItem={({item}) => (
            <DashboardCard
              title={item.title}
              icon={<item.icon width={28} height={28} />}
              onPress={() =>
                navigation.navigate(item.screen)
              }
            />
          )}
        />

      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },

  header: {
    backgroundColor: Colors.primary,

    paddingHorizontal: 22,
    paddingTop: 25,
    paddingBottom: 35,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  welcome: {
    color: '#D6E8FF',
    fontSize: 16,
  },

  username: {
    color: Colors.white,
    fontSize: 30,
    fontWeight: '700',
    marginTop: 3,
  },

  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,

    backgroundColor: 'rgba(255,255,255,0.20)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: Colors.white,
    fontSize: 22,
    fontWeight: '700',
  },

  logoutMenu: {
    position: 'absolute',
    top: 60,
    right: 0,

    width: 120,

    backgroundColor: Colors.white,

    borderRadius: 12,

    elevation: 5,

    paddingVertical: 12,
  },

  logoutText: {
    textAlign: 'center',
    color: '#D32F2F',
    fontWeight: '700',
  },

  content: {
    flex: 1,

    backgroundColor: '#F5F7FA',

    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,

    marginTop: -10,

    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 24,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 20,
  },

  row: {
    justifyContent: 'space-between',
  },
});
