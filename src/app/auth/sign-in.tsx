import Loader from '@/components/Loader';
import Fonts from '@/constants/Fonts';
import { supabase } from '@/lib/supabase';
import Button from '@/components/Button';
import BodyText from '@/components/BodyText';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

export default function SignInPage() {
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const showError = (text2: string) =>
    Toast.show({ type: 'error', text1: 'Could not continue', text2 });

  const submit = async (mode: 'log-in' | 'sign-up') => {
    const credentials = { email: email.trim(), password };

    if (!credentials.email || !password) {
      showError('Enter your email and password');

      return;
    }

    if (mode === 'sign-up' && password.length < 8) {
      showError('Use at least 8 characters for the password');

      return;
    }

    setLoading(true);

    try {
      if (mode === 'log-in') {
        const { error } = await supabase.auth.signInWithPassword(credentials);

        if (error) showError(error.message);

        // On success, the auth layout opens the app once the profile is loaded.
        return;
      }

      const { data, error } = await supabase.auth.signUp(credentials);

      if (error) {
        showError(error.message);
      } else if (!data.session) {
        Toast.show({
          type: 'success',
          text1: 'Check your email',
          text2: 'Open the link we sent, then log in here',
        });
      }
    } catch {
      showError('Check your internet connection and try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <StatusBar style="light" animated />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          backgroundColor: '#1B2128',

          flex: 1,

          alignItems: 'center',

          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingHorizontal: 25,
        }}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: Fonts.Inter700,
              fontSize: 30,
              color: 'white',
            }}
          >
            Finecy
          </Text>
        </View>

        <View style={{ width: '100%', marginBottom: 75, gap: 10 }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#9BA2AA"
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
          />

          <TextInput
            value={password}
            onChangeText={setPassword}
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#9BA2AA"
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoComplete="password"
            secureTextEntry
          />

          <Button
            text="Log in"
            textColor="white"
            color="#5AA4FE"
            onPress={() => submit('log-in')}
          />

          <Button
            text="Sign up"
            textColor="white"
            color="#1B2128"
            borderColor="#5AA4FE"
            onPress={() => submit('sign-up')}
          />
        </View>

        <View style={{ marginBottom: 35 }}>
          <BodyText
            style={{
              textAlign: 'center',
              fontSize: 15,
              color: '#D0D5DD',
            }}
          >
            By signing in, you agree to our{' '}
            <BodyText style={{ color: '#5AA4FE', fontSize: 15 }}>
              Terms of Service
            </BodyText>{' '}
            and{' '}
            <BodyText style={{ color: '#5AA4FE', fontSize: 15 }}>
              Privacy Policy
            </BodyText>
            .
          </BodyText>
        </View>

        {loading && <Loader text="One moment" />}
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 55,

    borderWidth: 1,
    borderColor: '#343B42',
    borderRadius: 16,

    paddingHorizontal: 20,

    color: 'white',
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
});
