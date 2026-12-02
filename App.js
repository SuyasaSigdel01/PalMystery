import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Button,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

const API_URL = 'http://192.168.1.64:8000';
const TOKEN_KEY = 'palmystery_token';

const Tab = createBottomTabNavigator();

function Placeholder({ title }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

function HomeScreen() {
  const [data, setData] = useState(null);
  const [lang, setLang] = useState('ne');
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(API_URL + '/rashifal');
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError('Cannot reach server');
      }
    }
    load();
  }, []);

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.container}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.date}>{data.date}</Text>
      <View style={styles.row}>
        <Button title="Nepali" onPress={() => setLang('ne')} />
        <Button title="English" onPress={() => setLang('en')} />
      </View>
      <FlatList
        data={data.readings}
        keyExtractor={(item) => item.rashi}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.rashi}</Text>
            <Text style={styles.cardBody}>{lang === 'ne' ? item.ne : item.en}</Text>
          </View>
        )}
      />
    </View>
  );
}

function ScanScreen() {
  return <Placeholder title="Scan" />;
}

function ReadingsScreen() {
  return <Placeholder title="Readings" />;
}

function ProfileScreen({ token, onLogout }) {
  const [profile, setProfile] = useState(null);
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [status, setStatus] = useState('');

  async function load() {
    try {
      const res = await fetch(API_URL + '/profile', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const data = await res.json();
      setProfile(data);
      setBirthDate(data.birth_date || '');
      setBirthTime(data.birth_time || '');
      setBirthPlace(data.birth_place || '');
    } catch (err) {
      setStatus('Cannot reach server');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save() {
    setStatus('Saving');
    try {
      const res = await fetch(API_URL + '/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({
          birth_date: birthDate,
          birth_time: birthTime,
          birth_place: birthPlace,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.detail || 'Save failed');
        return;
      }
      setStatus('Saved');
      load();
    } catch (err) {
      setStatus('Cannot reach server');
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.cardBody}>{profile ? profile.email : ''}</Text>
      <Text style={styles.rashi}>
        {profile && profile.rashi
          ? profile.rashi.english + '  ' + profile.rashi.nepali
          : 'Rashi not set'}
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Birth date, e.g. 1998-04-23"
        value={birthDate}
        onChangeText={setBirthDate}
      />
      <TextInput
        style={styles.input}
        placeholder="Birth time, e.g. 14:30"
        value={birthTime}
        onChangeText={setBirthTime}
      />
      <TextInput
        style={styles.input}
        placeholder="Birth place"
        value={birthPlace}
        onChangeText={setBirthPlace}
      />
      <Button title="Save" onPress={save} />
      <Text style={styles.cardBody}>{status}</Text>
      <View style={styles.logout}>
        <Button title="Log out" onPress={onLogout} color="#c00" />
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

function LockScreen({ onUnlock }) {
  const [error, setError] = useState('');

  async function tryUnlock() {
    setError('');

    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();

    if (!hasHardware || !enrolled) {
      onUnlock();
      return;
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock PalMystery',
    });

    if (result.success) {
      onUnlock();
    } else {
      setError('Unlock cancelled');
    }
  }

  useEffect(() => {
    tryUnlock();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>PalMystery</Text>
      <Text style={styles.cardBody}>Locked</Text>
      <Text style={styles.error}>{error}</Text>
      <Button title="Unlock" onPress={tryUnlock} />
      <StatusBar style="auto" />
    </View>
  );
}

function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogin() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(API_URL + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Login failed');
        return;
      }
      onLogin(data.token);
    } catch (err) {
      setError('Cannot reach server');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>PalMystery</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Button title={busy ? 'Please wait' : 'Log in'} onPress={handleLogin} disabled={busy} />
      <Text style={styles.error}>{error}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

export default function App() {
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    async function loadToken() {
      const saved = await SecureStore.getItemAsync(TOKEN_KEY);
      if (saved) {
        setToken(saved);
      }
      setLoading(false);
    }
    loadToken();
  }, []);

  async function handleLogin(newToken) {
    await SecureStore.setItemAsync(TOKEN_KEY, newToken);
    setToken(newToken);
    setUnlocked(true);
  }

  async function handleLogout() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUnlocked(false);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!token) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  if (!unlocked) {
    return <LockScreen onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Scan" component={ScanScreen} />
        <Tab.Screen name="Readings" component={ReadingsScreen} />
        <Tab.Screen name="Profile">
          {() => <ProfileScreen token={token} onLogout={handleLogout} />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  screen: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 48,
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 24,
    marginBottom: 12,
  },
  rashi: {
    fontSize: 18,
    fontWeight: '600',
    marginVertical: 12,
  },
  date: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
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
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
  },
  logout: {
    marginTop: 32,
  },
  error: {
    color: '#c00',
    marginTop: 12,
  },
});
