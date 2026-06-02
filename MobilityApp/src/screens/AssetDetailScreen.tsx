import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  BackHandler,
  TextInput,
  Modal,
  Alert,
} from 'react-native';

export default function AssetDetailScreen({
  onBack,
  asset,
}: any) {

  const [modalVisible, setModalVisible] = useState(false);
  const [newTag, setNewTag] = useState('');

  useEffect(() => {

    const backAction = () => {
      onBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();

  }, []);

  // Dummy Update Function
  const onSubmitTag = () => {

    if (newTag === '') {
      Alert.alert(
        'Error',
        'Please scan valid tag'
      );
      return;
    }

    Alert.alert(
      'Success',
      'Tag linked to the asset successfully'
    );

    setModalVisible(false);
    setNewTag('');
  };

  return (
    <SafeAreaView style={styles.container}>

      <StatusBar
        backgroundColor="#4C1D95"
        barStyle="light-content"
      />

      {/* Header */}
      <View style={styles.header}>

        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>
            ←
          </Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Asset Detail
        </Text>

      </View>

      {/* Asset Card */}
      <View style={styles.card}>

        <Text style={styles.assetName}>
          {asset?.name || 'Dell Laptop'}
        </Text>

        <View style={styles.infoRow}>
          <Text style={styles.label}>
            Barcode
          </Text>

          <Text style={styles.value}>
            {asset?.barcode || 'ZYD10001'}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>
            Asset Code
          </Text>

          <Text style={styles.value}>
            {asset?.asset_code_new || 'AST-001'}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>
            Status
          </Text>

          <Text style={styles.status}>
            {asset?.status || 'Active'}
          </Text>
        </View>

      </View>

      {/* Retag Button */}
      <TouchableOpacity
        style={styles.retagButton}
        activeOpacity={0.85}
        onPress={() => setModalVisible(true)}
      >
        <Text style={styles.retagButtonText}>
          Re-Tag Asset
        </Text>
      </TouchableOpacity>

      {/* Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
      >

        <View style={styles.modalOverlay}>

          <View style={styles.modalContainer}>

            <Text style={styles.modalTitle}>
              Update RFID Tag
            </Text>

            <TextInput
              placeholder="Scan / Enter New RFID"
              placeholderTextColor="#9CA3AF"
              value={newTag}
              onChangeText={setNewTag}
              style={styles.input}
            />

            <View style={styles.buttonRow}>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setModalVisible(false);
                  setNewTag('');
                }}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitButton}
                onPress={onSubmitTag}
              >
                <Text style={styles.submitText}>
                  Submit
                </Text>
              </TouchableOpacity>

            </View>

          </View>

        </View>

      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },

  header: {
    backgroundColor: '#5B21B6',

    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 18,

    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,

    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    marginRight: 14,
  },

  backArrow: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },

  headerTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },

  card: {
    backgroundColor: '#FFFFFF',

    margin: 18,
    borderRadius: 18,
    padding: 20,

    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 6,

    elevation: 4,
  },

  assetName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 20,
  },

  infoRow: {
    marginBottom: 16,
  },

  label: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 5,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  status: {
    fontSize: 16,
    fontWeight: '700',
    color: '#16A34A',
  },

  retagButton: {
    marginHorizontal: 18,
    backgroundColor: '#7C3AED',
    height: 52,

    borderRadius: 14,

    justifyContent: 'center',
    alignItems: 'center',
  },

  retagButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  modalContainer: {
    width: '85%',
    backgroundColor: '#FFFFFF',

    borderRadius: 18,
    padding: 22,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 18,
  },

  input: {
    height: 50,
    borderWidth: 1,
    borderColor: '#E5E7EB',

    borderRadius: 12,
    paddingHorizontal: 14,

    fontSize: 14,
    color: '#111827',

    marginBottom: 22,
  },

  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },

  cancelButton: {
    marginRight: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  cancelText: {
    color: '#6B7280',
    fontWeight: '600',
  },

  submitButton: {
    backgroundColor: '#7C3AED',

    paddingHorizontal: 20,
    paddingVertical: 10,

    borderRadius: 10,
  },

  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});