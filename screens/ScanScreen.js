import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, Image, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { API_URL } from '../config';

const INTERVAL_MS = 900;
const STREAK_NEEDED = 3;

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState(null);
  const [status, setStatus] = useState('Tap auto-capture, then show your palm');
  const [auto, setAuto] = useState(false);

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

    const shot = await cameraRef.current.takePictureAsync({ quality: 0.8 });
    setPhoto(shot.uri);
    setStatus('Captured');
  }

  async function checkFrame() {
    if (busyRef.current || !cameraRef.current) {
      return;
    }

    busyRef.current = true;

    try {
      const frame = await cameraRef.current.takePictureAsync({
        quality: 0.3,
        skipProcessing: true,
      });

      const form = new FormData();
      form.append('file', {
        uri: frame.uri,
        name: 'frame.jpg',
        type: 'image/jpeg',
      });

      const res = await fetch(API_URL + '/detect-hand', {
        method: 'POST',
        body: form,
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
      setStatus('Cannot reach server');
    } finally {
      busyRef.current = false;
    }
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
    return (
      <View style={styles.center}>
        <Image source={{ uri: photo }} style={styles.preview} />
        <Button title="Retake" onPress={() => setPhoto(null)} />
      </View>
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
  wrap: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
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
  body: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  preview: {
    width: 280,
    height: 373,
    resizeMode: 'contain',
    marginBottom: 16,
  },
});
