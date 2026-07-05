import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';

export default function IssueReservationScreen({
  navigation,
}: any) {
  const [searchText, setSearchText] = useState('');

  const reservationList = [
    {
      reservation: '00012345',
      item: '0010',
      material: '940038736',
      description: 'Cement Opc 43 Grade 50 Kg Bag',
      issueQty: '14',
      uom: 'BAG',
      postingDate: '12-09-2020',
    },
    {
      reservation: '00012346',
      item: '0020',
      material: '940038735',
      description: '1-Methyl-2-Pyrrolidinone',
      issueQty: '5',
      uom: 'L',
      postingDate: '12-09-2020',
    },
    {
      reservation: '00012347',
      item: '0030',
      material: '940038738',
      description: 'BIBO UNIT,3170CFM DRL WMS DEMO APP',
      issueQty: '8',
      uom: 'EA',
      postingDate: '13-09-2020',
    },
  ];

  const filteredData = reservationList.filter(
    item =>
      item.reservation.includes(searchText) ||
      item.material.includes(searchText) ||
      item.description
        .toLowerCase()
        .includes(searchText.toLowerCase()),
  );

  const renderItem = ({item}: any) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate(
          'IssueReservationDetail',
          {
            reservationData: item,
          },
        )
      }>
      <View style={styles.row}>
        <Text style={styles.reservation}>
          Reservation #{item.reservation}/{item.item}
        </Text>

        <Text style={styles.date}>
          {item.postingDate}
        </Text>
      </View>

      <Text style={styles.material}>
        {item.material} - {item.description}
      </Text>

      <Text style={styles.quantity}>
        Issue Qty : {item.issueQty} {item.uom}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>
        Issue Reservation
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search Reservation / Material"
        value={searchText}
        onChangeText={setSearchText}
      />

      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={(item, index) =>
          index.toString()
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 15,
  },

  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
  },

  searchInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DADADA',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 15,
  },

  card: {
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 12,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DDD',
    elevation: 2,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  reservation: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#4A2E8C',
    flex: 1,
  },

  date: {
    fontSize: 14,
    color: '#777',
    marginLeft: 10,
  },

  material: {
    marginTop: 8,
    fontSize: 15,
    color: '#555',
  },

  quantity: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },
});