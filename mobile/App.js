import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity, TextInput, SafeAreaView, ScrollView } from 'react-native';

export default function App() {
  const [activeTab, setActiveTab] = useState('putaway');
  const [binInput, setBinInput] = useState('');
  const [serialInput, setSerialInput] = useState('');

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.logoText}>TIMAD <Text style={styles.logoSub}>WMS Mobile</Text></Text>
        <View style={styles.statusBadge}>
          <View style={styles.onlineDot} />
          <Text style={styles.statusText}>Server Connected</Text>
        </View>
      </View>

      {/* Operation Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'putaway' && styles.tabActive]}
          onPress={() => setActiveTab('putaway')}
        >
          <Text style={[styles.tabLabel, activeTab === 'putaway' && styles.tabLabelActive]}>📥 Putaway</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'transfer' && styles.tabActive]}
          onPress={() => setActiveTab('transfer')}
        >
          <Text style={[styles.tabLabel, activeTab === 'transfer' && styles.tabLabelActive]}>🔄 Bin Transfer</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'stock' && styles.tabActive]}
          onPress={() => setActiveTab('stock')}
        >
          <Text style={[styles.tabLabel, activeTab === 'stock' && styles.tabLabelActive]}>🔍 Bin Stock</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {activeTab === 'putaway' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Putaway Operation</Text>
            <Text style={styles.cardSub}>Scan destination bin and unit serial QR numbers.</Text>

            <Text style={styles.label}>Step 1 • Destination Bin Code</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. BIN-COLD-01-A03"
              placeholderTextColor="#64748b"
              value={binInput}
              onChangeText={setBinInput}
              autoCapitalize="characters"
            />

            <Text style={styles.label}>Step 2 • Scan Serial Number (SR No)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. SN-000224"
              placeholderTextColor="#64748b"
              value={serialInput}
              onChangeText={setSerialInput}
              autoCapitalize="characters"
            />

            <TouchableOpacity style={styles.actionBtn}>
              <Text style={styles.actionBtnText}>Confirm Putaway Task</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'transfer' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Bin-to-Bin Stock Transfer</Text>
            <Text style={styles.cardSub}>Transfer materials between different warehouse bins.</Text>
            
            <Text style={styles.label}>Source Bin Code</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. BIN-COLD-01-A01"
              placeholderTextColor="#64748b"
              autoCapitalize="characters"
            />

            <Text style={styles.label}>Destination Bin Code</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. BIN-COLD-01-A03"
              placeholderTextColor="#64748b"
              autoCapitalize="characters"
            />

            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#059669' }]}>
              <Text style={styles.actionBtnText}>Execute Bin Transfer</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'stock' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Bin Stock Lookup</Text>
            <Text style={styles.cardSub}>Search active stock positions and serial numbers.</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Search Bin, Material or Serial (SN-000031)..."
              placeholderTextColor="#64748b"
            />

            <View style={styles.stockItem}>
              <Text style={styles.stockMaterial}>MAT-SER-08</Text>
              <Text style={styles.stockDesc}>High-Speed CNC Spindle Assembly</Text>
              <View style={styles.stockRow}>
                <Text style={styles.stockBin}>BIN-COLD-01-A03</Text>
                <Text style={styles.stockQty}>5 Units Available</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#38bdf8',
  },
  logoSub: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '400',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  statusText: {
    color: '#10b981',
    fontSize: 11,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    padding: 4,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#2563eb',
  },
  tabLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
  },
  cardSub: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 16,
  },
  label: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#f8fafc',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  actionBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  stockItem: {
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 8,
  },
  stockMaterial: {
    color: '#38bdf8',
    fontSize: 14,
    fontWeight: '700',
  },
  stockDesc: {
    color: '#94a3b8',
    fontSize: 12,
    marginVertical: 2,
  },
  stockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  stockBin: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '600',
  },
  stockQty: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '700',
  },
});
