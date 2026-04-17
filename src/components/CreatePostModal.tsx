import { useState } from 'react';
import { View, StyleSheet, Image, Alert } from 'react-native';
import { Modal, Portal } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { createPost, uploadPostImage } from '../services/postService';
import { useAppTheme } from '../theme';
import { PillButton, MutedText } from './tabs/TabThemePrimitives';
import { GlassTextInput } from './forms/GlassTextInput';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  userId: string;
  onCreated: () => void;
};

export function CreatePostModal({ visible, onDismiss, userId, onCreated }: Props) {
  const { darkGlass } = useAppTheme();
  const [caption, setCaption] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to photos to add an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const onSubmit = async () => {
    if (!userId) return;
    setLoading(true);
    let imageUrl: string | null = null;
    if (imageUri) {
      imageUrl = await uploadPostImage(userId, imageUri);
    }
    const post = await createPost(userId, { caption: caption.trim() || undefined, image_url: imageUrl || undefined });
    setLoading(false);
    if (post) {
      setCaption('');
      setImageUri(null);
      onCreated();
      onDismiss();
    }
  };

  const onClose = () => {
    setCaption('');
    setImageUri(null);
    onDismiss();
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onClose}
        contentContainerStyle={[
          styles.modal,
          {
            backgroundColor: darkGlass.cardSurface,
            borderColor: darkGlass.border,
          },
        ]}
      >
        <View style={styles.content}>
          <MutedText style={styles.modalTitle}>Create post</MutedText>
          <GlassTextInput
            label="Caption"
            value={caption}
            onChangeText={setCaption}
            multiline
            style={styles.input}
          />
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.preview} />
          ) : (
            <PillButton variant="outline" onPress={pickImage}>
              Pick image
            </PillButton>
          )}
          <View style={styles.actions}>
            <PillButton variant="ghost" onPress={onClose}>
              Cancel
            </PillButton>
            <PillButton variant="primary" onPress={onSubmit} loading={loading}>
              Post
            </PillButton>
          </View>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { margin: 24, borderRadius: 16, padding: 16, borderWidth: 1 },
  content: {},
  modalTitle: { marginBottom: 8, fontSize: 16, fontWeight: '700' },
  input: { marginBottom: 16 },
  preview: { width: '100%', height: 200, borderRadius: 8, marginBottom: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
});
