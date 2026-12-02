import { useRef, useState } from 'react';
import { ActivityIndicator, Button, Image, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState(null);
  const cameraRef = useRef(null);

  async function shoot() {
    if (!cameraRef.current) {
      return;
    }
    const result = await cameraRef.current.takePictureAsync({ quality: 0.7 });
    setPhoto(result.uri);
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
      <View style={styles.shutter}>
        <Button title="Capture" onPress={shoot} />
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
  shutter: {
    padding: 20,
    backgroundColor: '#000',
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
