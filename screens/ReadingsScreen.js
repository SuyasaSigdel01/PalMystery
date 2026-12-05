import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Button,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { API_URL } from '../config';

export default function ReadingsScreen({ token }) {
  const [rows, setRows] = useState(null);
  const [lang, setLang] = useState('ne');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(API_URL + '/readings', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const data = await res.json();
      setRows(data.readings || []);
      setError('');
    } catch (err) {
      setError('Cannot reach server');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  if (!rows) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (rows.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>
          No readings yet. Scan your palm on the Scan tab.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.row}>
        <Button title="Nepali" onPress={() => setLang('ne')} />
        <Button title="English" onPress={() => setLang('en')} />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.shape}>{item.shape} hand</Text>
            <Text style={styles.when}>{item.created_at}</Text>
            <Text style={styles.body}>
              {lang === 'ne' ? item.ne : item.en}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  center: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 12,
  },
  card: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
  },
  shape: {
    fontSize: 16,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  when: {
    fontSize: 12,
    color: '#888',
    marginBottom: 8,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
  },
  empty: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  error: {
    color: '#c00',
  },
});
