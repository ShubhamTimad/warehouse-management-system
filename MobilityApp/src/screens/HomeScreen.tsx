import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ScrollView,
} from 'react-native';

export default function HomeScreen({
  onAssetPress,
  onOrderPress,
  onAssetInfoPress,
  onLogout,
}: any) {

  const cards = [
    {
      title: 'Asset Tag',
      subtitle: 'Manage and track assets',
      color: '#4F46E5',
      onPress: onAssetPress,
    },
    {
      title: 'Order List',
      subtitle: 'View and manage orders',
      color: '#7C3AED',
      onPress: onOrderPress,
    },
    {
      title: 'Asset Information',
      subtitle: 'Check asset details',
      color: '#DB2777',
      onPress: onAssetInfoPress,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor="#4C1D95"
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
      >

        {/* Header */}
        <View style={styles.header}>

          <View>
            <Text style={styles.welcomeText}>
              Welcome
            </Text>

            <Text style={styles.headerTitle}>
              Zydus AMS
            </Text>

            <Text style={styles.headerSubtitle}>
              Asset Management System
            </Text>
          </View>

          <TouchableOpacity
            style={styles.logoutButton}
            activeOpacity={0.85}
            onPress={onLogout}
          >
            <Text style={styles.logoutText}>
              Logout
            </Text>
          </TouchableOpacity>

        </View>

        {/* Section Title */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>
            Quick Access
          </Text>
        </View>

        {/* Menu Cards */}
        <View style={styles.cardContainer}>

          {cards.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.card}
              activeOpacity={0.88}
              onPress={item.onPress}
            >

              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: item.color }
                ]}
              />

              <View style={styles.cardContent}>

                <Text style={styles.cardTitle}>
                  {item.title}
                </Text>

                <Text style={styles.cardSubtitle}>
                  {item.subtitle}
                </Text>

              </View>

              <Text style={styles.arrow}>
                ›
              </Text>

            </TouchableOpacity>
          ))}

        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },

  header: {
    backgroundColor: '#5B21B6',

    paddingTop: 34,
    paddingBottom: 30,
    paddingHorizontal: 22,

    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.12,
    shadowRadius: 8,

    elevation: 8,
  },

  welcomeText: {
    color: '#DDD6FE',
    fontSize: 13,
    marginBottom: 5,
  },

  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  headerSubtitle: {
    fontSize: 13,
    color: '#E9D5FF',
    marginTop: 4,
  },

  logoutButton: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },

  logoutText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },

  sectionContainer: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },

  cardContainer: {
    paddingHorizontal: 18,
    paddingBottom: 20,
  },

  card: {
    backgroundColor: '#FFFFFF',

    borderRadius: 20,

    paddingVertical: 20,
    paddingHorizontal: 18,

    marginBottom: 18,

    flexDirection: 'row',
    alignItems: 'center',

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,

    elevation: 5,
  },

  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    marginRight: 16,
  },

  cardContent: {
    flex: 1,
  },

  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 5,
  },

  cardSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 20,
  },

  arrow: {
    fontSize: 30,
    color: '#9CA3AF',
    marginLeft: 10,
  },
});
