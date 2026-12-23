import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import Fonts from '@/constants/Fonts';
import { themed, themes, useTheme } from '@/constants/theme';
import { applyMemory } from '@/lib/categoryMemory';
import {
  draftFromScan,
  emptyDraft,
  type ReceiptDraft,
} from '@/lib/receiptDraft';
import {
  discardScan,
  keepLocalDraft,
  loadLocalDraft,
  loadMemory,
  newId,
  scanReceipt,
} from '@/lib/receipts';
import { useAuth } from '@/providers/AuthProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import FA6 from '@expo/vector-icons/FontAwesome6';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

const MAX_WIDTH = 1600;

// Controls over the camera picture look the same in light and dark mode.
const CAMERA = themes.dark;

type Photo = { scanId: string; uri: string; base64: string };

export default function ScanReceiptPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const ask = useDialog();
  const { session } = useAuth();
  const { categories } = useCategories();
  const userId = session?.user.id ?? '';

  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [focused, setFocused] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [busy, setBusy] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [draftId, setDraftId] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setDraftId(loadLocalDraft(userId)?.id);

      return () => setFocused(false);
    }, [userId]),
  );

  const run = async (label: string, work: () => Promise<void>) => {
    if (busy) return;

    setBusy(label);

    try {
      await work();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'That did not work',
        text2: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setBusy('');
    }
  };

  const prepare = async (source: { uri: string; width: number }) => {
    const context = ImageManipulator.manipulate(source.uri);

    if (source.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });

    const image = await context.renderAsync();
    const { uri, base64 } = await image.saveAsync({
      compress: 0.8,
      format: SaveFormat.JPEG,
      base64: true,
    });

    if (!base64) throw new Error('This photo could not be opened.');

    // Trying the same photo again reuses its id, so a finished scan is never paid for twice.
    setPhoto({ scanId: newId(), uri, base64 });
  };

  const takePhoto = () =>
    run('Preparing photo', async () => {
      const taken = await cameraRef.current?.takePictureAsync({
        shutterSound: false,
      });

      if (!taken) throw new Error('No photo was taken. Please try again.');

      await prepare(taken);
    });

  const choosePhoto = () =>
    run('Preparing photo', async () => {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
      });

      if (!result.canceled) await prepare(result.assets[0]);
    });

  const startDraft = (draft: ReceiptDraft) => {
    const replaced = loadLocalDraft(userId)?.scanId;

    keepLocalDraft(userId, draft);

    if (replaced && replaced !== draft.scanId) {
      discardScan(replaced).catch(() =>
        console.warn('A replaced scan could not be removed'),
      );
    }
  };

  const openDraft = (id: string) => {
    setPhoto(null);
    router.push(`/receipts/${id}?draft=1`);
  };

  // A new receipt replaces an unfinished one only after the person agrees.
  const replacingDraft = (action: () => void) => {
    if (!draftId) return action();

    ask({
      title: 'Replace your unfinished receipt?',
      message: 'The receipt you have not saved yet will be removed.',
      actions: [{ text: 'Keep it' }, { text: 'Replace', onPress: action }],
    });
  };

  const readPhoto = ({ scanId, base64 }: Photo) =>
    run('Reading your receipt', async () => {
      const [result, memory] = await Promise.all([
        scanReceipt(scanId, base64),
        loadMemory().catch(() => []), // without it, the scanner's own choices are shown
      ]);

      startDraft(
        applyMemory(
          draftFromScan(scanId, result.extraction),
          memory,
          categories,
        ),
      );

      if (result.already_saved) {
        Toast.show({
          type: 'warn',
          text1: 'You may have this one already',
          text2: 'You saved a receipt from the same photo before.',
        });
      }

      openDraft(scanId);
    });

  const enterByHand = () => {
    const draft = emptyDraft(newId());

    startDraft(draft);
    openDraft(draft.id);
  };

  const finishDraft = draftId && (
    <Button
      text="Finish your last receipt"
      onPress={() => openDraft(draftId)}
    />
  );

  const otherWays = (
    <View style={styles.links}>
      <Pressable style={styles.link} onPress={choosePhoto}>
        <BodyText style={styles.linkText}>Choose a photo</BodyText>
      </Pressable>

      <Pressable
        style={styles.link}
        onPress={() => replacingDraft(enterByHand)}
      >
        <BodyText style={styles.linkText}>Enter by hand</BodyText>
      </Pressable>
    </View>
  );

  if (photo) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Image
          source={{ uri: photo.uri }}
          style={{ flex: 1 }}
          contentFit="contain"
          accessibilityLabel="Your receipt photo"
        />

        <View style={{ padding: 20, gap: 10 }}>
          <BodyText style={styles.advice}>
            Can you read the total and every line? The photo is sent to OpenAI
            to be read.
          </BodyText>

          <Button
            text="Read this receipt"
            onPress={() => replacingDraft(() => readPhoto(photo))}
          />

          <Button
            text="Use another photo"
            kind="outline"
            onPress={() => setPhoto(null)}
          />
        </View>

        {!!busy && <Loader text={busy} />}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {permission?.granted ? (
        <>
          {focused && (
            <>
              <StatusBar style="light" />
              <CameraView
                style={{ flex: 1 }}
                ref={cameraRef}
                autofocus="on"
                enableTorch={torchEnabled}
                responsiveOrientationWhenOrientationLocked
              />
            </>
          )}

          <Pressable
            style={[
              styles.torch,
              { top: insets.top + 16 },
              torchEnabled && { backgroundColor: CAMERA.text },
            ]}
            accessibilityLabel="Flashlight"
            onPress={() => setTorchEnabled((enabled) => !enabled)}
          >
            <Ionicons
              name="flashlight"
              size={22}
              color={torchEnabled ? CAMERA.background : CAMERA.text}
            />
          </Pressable>

          <View style={styles.controls}>
            {finishDraft}

            <Pressable
              style={styles.capture}
              accessibilityLabel="Take photo"
              onPress={takePhoto}
              disabled={!!busy}
            >
              <FA6 name="camera" size={26} color={theme.onAccent} />
            </Pressable>

            {otherWays}
          </View>
        </>
      ) : (
        <View style={styles.permission}>
          {finishDraft}

          <BodyText style={styles.advice}>
            Allow the camera to photograph receipts, or add one another way.
          </BodyText>

          {permission && (
            <Button text="Allow camera" onPress={requestPermission} />
          )}

          {otherWays}
        </View>
      )}

      {!!busy && <Loader text={busy} />}
    </View>
  );
}

const useStyles = themed((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  permission: { flex: 1, justifyContent: 'center', padding: 20, gap: 16 },
  advice: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  torch: {
    position: 'absolute',
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${CAMERA.background}AA`,
  },
  controls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    gap: 16,
    alignItems: 'center',
  },
  capture: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.accent,
  },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  link: {
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: CAMERA.surface,
  },
  linkText: { color: CAMERA.text, fontSize: 15, fontFamily: Fonts.Inter600 },
}));
