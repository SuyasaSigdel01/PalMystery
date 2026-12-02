import { useCallback, useEffect, useState } from 'react';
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
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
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

function HomeScreen({ token }) {
  const [data, setData] = useState(null);
  const [myRashi, setMyRashi] = useState(null);
  const [lang, setLang] = useState('ne');
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const rashifalRes = await fetch(API_URL + '/rashifal');
      const rashifalJson = await rashifalRes.json();

      const profileRes = await fetch(API_URL + '/profile', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const profileJson = await profileRes.json();

      setData(rashifalJson);
      setMyRashi(profileJson.rashi ? profileJson.rashi.english : null);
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

  const mine = myRashi
    ? data.readings.find((item) => item.rashi === myRashi)
    : null;

  const list = mine && !showAll ? [mine] : data.readings;

  return (
    <View style={styles.screen}>
      <Text style={styles.date}>{data.date}</Text>

      <View style={styles.row}>
        <Button title="Nepali" onPress={() => setLang('ne')} />
        <Button title="English" onPress={() => setLang('en')} />
      </View>

      {!mine ? (
        <Text style={styles.hint}>
          Set your birth date and time in Profile to see your own rashifal.
        </Text>
      ) : null}

      <FlatList
        data={list}
        keyExtractor={(item) => item.rashi}
        renderItem={({ item }) => (
          <View style={item.rashi === myRashi ? styles.cardMine : styles.card}>
            <Text style={styles.cardTitle}>{item.rashi}</Text>
            <Text style={styles.cardBody}>{lang === 'ne' ? item.ne : item.en}</Text>
          </View>
        )}
      />

      {mine ? (
        <View style={styles.toggle}>
          <Button
            title={showAll ? 'Show only mine' : 'Show all 12'}
            onPress={() => setShowAll(!showAll)}
          />
        </View>
      ) : null}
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

function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(API_URL + '/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Failed');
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
      <Button
        title={busy ? 'Please wait' : mode === 'login' ? 'Log in' : 'Create account'}
        onPress={submit}
        disabled={busy}
      />
      <Text style={styles.error}>{error}</Text>
      <View style={styles.switchMode}>
        <Button
          title={
            mode === 'login'
              ? 'New here? Create an account'
              : 'Already have an account? Log in'
          }
          onPress={() => {
            setMode(mode === 'login' ? 'signup' : 'login');
            setError('');
          }}
        />
      </View>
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
    return <AuthScreen onLogin={handleLogin} />;
  }

  if (!unlocked) {
    return <LockScreen onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Home">
          {() => <HomeScreen token={token} />}
        </Tab.Screen>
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
  hint: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    marginBottom: 12,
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
  cardMine: {
    borderWidth: 2,
    borderColor: '#333',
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
  toggle: {
    paddingVertical: 12,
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
  switchMode: {
    marginTop: 24,
  },
  error: {
    color: '#c00',
    marginTop: 12,
  },
});
