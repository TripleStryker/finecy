import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import Fonts from '@/constants/Fonts';
import IconSize from '@/svg/enums/IconSize';
import CloseIcon from '@/svg/icons/CloseIcon';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

type AuthFormProps = {
  title: string;
  hint?: string;
  loadingText: string;

  // A new password is asked twice, because it cannot be reset in the app
  isNewPassword?: boolean;

  // Returns the error message if something went wrong
  onSubmit: (email: string, password: string) => Promise<string | undefined>;
};

export default function AuthForm({
  title,
  hint,
  loadingText,
  isNewPassword,
  onSubmit,
}: AuthFormProps) {
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeatedPassword, setRepeatedPassword] = useState('');

  const [loading, setLoading] = useState(false);

  const showError = (message: string) =>
    Toast.show({
      type: 'error',

      text1: `${title} failed`,
      text2: message,
    });

  const submit = async () => {
    if (!email.trim() || !password) {
      showError('Enter your email and password');

      return;
    }

    if (isNewPassword && password !== repeatedPassword) {
      showError('The passwords are not the same');

      return;
    }

    setLoading(true);

    const error = await onSubmit(email.trim(), password);

    setLoading(false);

    if (error) {
      console.error(`[AuthForm] Error: ${error}`);

      showError(error);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={{
          padding: 25,
          paddingBottom: insets.bottom + 25,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          style={{ padding: 4, alignSelf: 'flex-start' }}
          onPress={() => router.back()}
        >
          <CloseIcon size={IconSize.MD} />
        </Pressable>

        <BodyText style={styles.title}>{title}</BodyText>

        {hint && <BodyText style={styles.hint}>{hint}</BodyText>}

        <TextInput
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#666F76"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />

        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#666F76"
          autoCapitalize="none"
          secureTextEntry
        />

        {isNewPassword && (
          <TextInput
            value={repeatedPassword}
            onChangeText={setRepeatedPassword}
            style={styles.input}
            placeholder="Repeat password"
            placeholderTextColor="#666F76"
            autoCapitalize="none"
            secureTextEntry
          />
        )}

        <Button style={{ marginTop: 40 }} text={title} onPress={submit} />
      </ScrollView>

      {loading && <Loader text={loadingText} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1B2128',
  },
  title: {
    color: 'white',
    fontFamily: Fonts.Inter700,
    fontSize: 30,

    marginTop: 40,
  },
  hint: {
    color: '#9BA2AA',

    marginTop: 12,
  },
  input: {
    color: '#D0D5DD',
    fontSize: 18,

    marginTop: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
});
