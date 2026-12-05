import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Button,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { API_URL } from '../config';

const INTERVAL_MS = 900;
const STREAK_NEEDED = 3;
const FRAMES = 3;
const FRAME_GAP_MS = 250;

export default function ScanScreen({ token }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState(null);
  const [reading, setReading] = useState(null);
  const [lang, setLang] = useState('ne');
  const [status, setStatus] = useState('Tap auto-capture, then show your palm');
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);

  const cameraRef = useRef(null);
  const busyRef = useRef(false);
  const streakRef = useRef(0);

  useEffect(() => {
    if (!auto) {
      return;
    }

    const timer = setInterval(checkFrame, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [auto]);

  async function capture() {
    setAuto(false);
    streakRef.current = 0;
    setStatus('Hold still');
    setBusy(true);

    const frames = [];
    let firstUri = null;

    try {
      for (let i = 0; i < FRAMES; i++) {
        const shot = await cameraRef.current.takePictureAsync({
          quality: 0.6,
          base64: true,
        });

        if (!firstUri) {
          firstUri = shot.uri;
          setPhoto(shot.uri);
        }

        frames.push(shot.base64);

        if (i < FRAMES - 1) {
          await new Promise((resolve) => setTimeout(resolve, FRAME_GAP_MS));
        }
      }

      setStatus('Reading your palm');

      const res = await fetch(API_URL + '/read-palm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: frames, token: token }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus(data.detail || 'Could not read that palm');
        return;
      }

      setReading(data);
      setStatus('');
    } catch (err) {
      setStatus('Error: ' + String(err));
    } finally {
      setBusy(false);
    }
  }

  async function checkFrame() {
    if (busyRef.current || !cameraRef.current) {
      return;
    }

    busyRef.current = true;

    try {
      const frame = await cameraRef.current.takePictureAsync({
        quality: 0.3,
        base64: true,
        skipProcessing: true,
      });

      const res = await fetch(API_URL + '/detect-hand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: frame.base64 }),
      });
      const data = await res.json();

      setStatus(data.reason);

      if (data.ok) {
        streakRef.current = streakRef.current + 1;
        if (streakRef.current >= STREAK_NEEDED) {
          await capture();
        }
      } else {
        streakRef.current = 0;
      }
    } catch (err) {
      setStatus('Error: ' + String(err));
    } finally {
      busyRef.current = false;
    }
  }

  function reset() {
    setPhoto(null);
    setReading(null);
    setStatus('Tap auto-capture, then show your palm');
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>
          Camera access is needed to scan your palm or china.
        </Text>
        <Button title="Allow camera" onPress={requestPermission} />
      </View>
    );
  }

  if (photo) {
    const m = reading ? reading.measurement : null;

    return (
      <ScrollView contentContainerStyle={styles.result}>
        <Image source={{ uri: photo }} style={styles.preview} />

        {busy ? <ActivityIndicator /> : null}
        {status ? <Text style={styles.status2}>{status}</Text> : null}

        {reading ? (
          <View style={styles.readingBox}>
            <Text style={styles.shape}>{m.shape} hand</Text>
            <Text style={styles.ratios}>
              palm {m.palm_ratio} (±{m.palm_ratio_spread}) · fingers{' '}
              {m.finger_ratio} (±{m.finger_ratio_spread}) · {m.frames_used}/
              {m.frames_sent} frames
            </Text>

            <View style={styles.row}>
              <Button title="Nepali" onPress={() => setLang('ne')} />
              <Button title="English" onPress={() => setLang('en')} />
            </View>

            <Text style={styles.body}>
              {lang === 'ne' ? reading.reading.ne : reading.reading.en}
            </Text>
          </View>
        ) : null}

        <Button title="Scan again" onPress={reset} />
      </ScrollView>
    );
  }

  return (
    <View style={styles.wrap}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />

      <View style={styles.overlay}>
        <Text style={styles.status}>{status}</Text>
      </View>

      <View style={styles.controls}>
        <Button
          title={auto ? 'Stop auto-capture' : 'Start auto-capture'}
          onPress={() => {
            streakRef.current = 0;
            setAuto(!auto);
          }}
        />
        <Button title="Capture now" onPress={capture} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  status: {
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    fontSize: 14,
  },
  status2: {
    fontSize: 14,
    color: '#666',
    marginVertical: 8,
    textAlign: 'center',
  },
  controls: {
    padding: 16,
    backgroundColor: '#000',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  center: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  result: {
    backgroundColor: '#fff',
    alignItems: 'center',
    padding: 20,
    paddingTop: 40,
  },
  body: { fontSize: 14, lineHeight: 21, marginBottom: 16 },
  preview: {
    width: 220,
    height: 293,
    resizeMode: 'contain',
    marginBottom: 16,
  },
  readingBox: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  shape: { fontSize: 18, fontWeight: '600', textTransform: 'capitalize' },
  ratios: { fontSize: 12, color: '#888', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 16, marginBottom: 12 },
});
